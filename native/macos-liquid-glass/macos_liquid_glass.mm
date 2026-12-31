#import <Cocoa/Cocoa.h>
#import <objc/message.h>
#import <objc/runtime.h>
#include <node_api.h>
#include <cctype>
#include <cstring>
#include <string>

namespace {

NSString *const kGlassViewIdentifier = @"PacilReadNativeLiquidGlassView";

Class GetGlassEffectViewClass() {
  return NSClassFromString(@"NSGlassEffectView");
}

void RunOnMainSync(void (^block)(void)) {
  if ([NSThread isMainThread]) {
    block();
  } else {
    dispatch_sync(dispatch_get_main_queue(), block);
  }
}

bool ExtractWindowAndContentView(
    napi_env env,
    napi_value bufferVal,
    NSWindow *__strong *outWindow,
    NSView *__strong *outContentView) {
  bool isBuffer = false;
  if (napi_is_buffer(env, bufferVal, &isBuffer) != napi_ok || !isBuffer) {
    return false;
  }

  void *data = nullptr;
  size_t length = 0;
  if (napi_get_buffer_info(env, bufferVal, &data, &length) != napi_ok ||
      data == nullptr || length < sizeof(void *)) {
    return false;
  }

  void *rawPtr = nullptr;
  std::memcpy(&rawPtr, data, sizeof(void *));
  if (rawPtr == nullptr) {
    return false;
  }

  id obj = (__bridge id)rawPtr;
  if (obj == nil) {
    return false;
  }

  if ([obj isKindOfClass:[NSWindow class]]) {
    NSWindow *window = (NSWindow *)obj;
    *outWindow = window;
    *outContentView = [window contentView];
    return *outContentView != nil;
  }

  if ([obj isKindOfClass:[NSView class]]) {
    NSView *view = (NSView *)obj;
    NSWindow *window = [view window];
    *outWindow = window;
    *outContentView = window != nil ? [window contentView] : view;
    return *outContentView != nil;
  }

  return false;
}

NSView *FindExistingGlassView(NSView *contentView) {
  if (contentView == nil) return nil;
  for (NSView *subview in [contentView subviews]) {
    if ([[subview identifier] isEqualToString:kGlassViewIdentifier]) {
      return subview;
    }
  }
  return nil;
}

void ApplyAppearanceToGlassView(NSView *glassView, bool dark) {
  if (glassView == nil) return;
  NSAppearanceName name = dark ? NSAppearanceNameDarkAqua : NSAppearanceNameAqua;
  NSAppearance *appearance = [NSAppearance appearanceNamed:name];
  if (appearance != nil) {
    [glassView setAppearance:appearance];
  }
}

SEL SetterFromKey(const std::string &key, bool privateVariant) {
  std::string name;
  if (privateVariant) {
    if (!key.empty() && key.front() != '_') {
      name = "_" + key;
    } else {
      name = key;
    }
    name = "set" + name;
  } else {
    if (key.empty()) return nil;
    name = "set";
    name += static_cast<char>(std::toupper(static_cast<unsigned char>(key[0])));
    name += key.substr(1);
  }
  name += ":";
  return sel_registerName(name.c_str());
}

SEL ResolveSetter(id obj, const char *cKey) {
  if (!obj || !cKey) return nil;
  std::string key(cKey);
  if (key.empty()) return nil;
  SEL sel = SetterFromKey(key, true);
  if ([obj respondsToSelector:sel]) return sel;
  sel = SetterFromKey(key, false);
  if ([obj respondsToSelector:sel]) return sel;
  return nil;
}

void ApplyIntProperty(id obj, const char *key, long long value) {
  SEL sel = ResolveSetter(obj, key);
  if (sel && [obj respondsToSelector:sel]) {
    ((void (*)(id, SEL, long long))objc_msgSend)(obj, sel, value);
  }
}

void ConfigureGlassViewProperties(
    NSView *glassView,
    NSInteger styleValue,
    double cornerRadius,
    long long variant,
    long long scrim,
    long long subdued,
    bool hasTint,
    double tintR,
    double tintG,
    double tintB,
    double tintA) {
  if (glassView == nil) return;

  SEL setStyleSel = NSSelectorFromString(@"setStyle:");
  if ([glassView respondsToSelector:setStyleSel]) {
    ((void (*)(id, SEL, NSInteger))objc_msgSend)(glassView, setStyleSel, styleValue);
  }

  if (variant >= 0) {
    ApplyIntProperty(glassView, "variant", variant);
  }
  if (scrim >= 0) {
    if (ResolveSetter(glassView, "scrimState")) {
      ApplyIntProperty(glassView, "scrimState", scrim);
    } else {
      ApplyIntProperty(glassView, "scrim", scrim);
    }
  }
  if (subdued >= 0) {
    if (ResolveSetter(glassView, "subduedState")) {
      ApplyIntProperty(glassView, "subduedState", subdued);
    } else {
      ApplyIntProperty(glassView, "subdued", subdued);
    }
  }

  SEL setCornerRadiusSel = NSSelectorFromString(@"setCornerRadius:");
  if ([glassView respondsToSelector:setCornerRadiusSel]) {
    ((void (*)(id, SEL, CGFloat))objc_msgSend)(
        glassView, setCornerRadiusSel, static_cast<CGFloat>(cornerRadius));
  } else if (cornerRadius > 0.0) {
    glassView.wantsLayer = YES;
    glassView.layer.cornerRadius = static_cast<CGFloat>(cornerRadius);
    glassView.layer.masksToBounds = YES;
  }

  SEL setTintColorSel = NSSelectorFromString(@"setTintColor:");
  if ([glassView respondsToSelector:setTintColorSel]) {
    NSColor *tintColor = hasTint
        ? [NSColor colorWithSRGBRed:tintR green:tintG blue:tintB alpha:tintA]
        : nil;
    ((void (*)(id, SEL, id))objc_msgSend)(glassView, setTintColorSel, tintColor);
  }
}

bool ReadBoolOption(napi_env env, napi_value obj, const char *key, bool fallback) {
  napi_valuetype type = napi_undefined;
  if (napi_typeof(env, obj, &type) != napi_ok || type != napi_object) return fallback;
  bool hasProp = false;
  if (napi_has_named_property(env, obj, key, &hasProp) != napi_ok || !hasProp) return fallback;
  napi_value val;
  if (napi_get_named_property(env, obj, key, &val) != napi_ok) return fallback;
  bool result = fallback;
  if (napi_get_value_bool(env, val, &result) != napi_ok) return fallback;
  return result;
}

double ReadDoubleOption(napi_env env, napi_value obj, const char *key, double fallback) {
  napi_valuetype type = napi_undefined;
  if (napi_typeof(env, obj, &type) != napi_ok || type != napi_object) return fallback;
  bool hasProp = false;
  if (napi_has_named_property(env, obj, key, &hasProp) != napi_ok || !hasProp) return fallback;
  napi_value val;
  if (napi_get_named_property(env, obj, key, &val) != napi_ok) return fallback;
  double result = fallback;
  if (napi_get_value_double(env, val, &result) != napi_ok) return fallback;
  return result;
}

long long ReadInt64Option(napi_env env, napi_value obj, const char *key, long long fallback) {
  napi_valuetype type = napi_undefined;
  if (napi_typeof(env, obj, &type) != napi_ok || type != napi_object) return fallback;
  bool hasProp = false;
  if (napi_has_named_property(env, obj, key, &hasProp) != napi_ok || !hasProp) return fallback;
  napi_value val;
  if (napi_get_named_property(env, obj, key, &val) != napi_ok) return fallback;
  int64_t result = fallback;
  if (napi_get_value_int64(env, val, &result) != napi_ok) return fallback;
  return static_cast<long long>(result);
}

std::string ReadStringOption(napi_env env, napi_value obj, const char *key, const char *fallback) {
  napi_valuetype type = napi_undefined;
  if (napi_typeof(env, obj, &type) != napi_ok || type != napi_object) return fallback;
  bool hasProp = false;
  if (napi_has_named_property(env, obj, key, &hasProp) != napi_ok || !hasProp) return fallback;
  napi_value val;
  if (napi_get_named_property(env, obj, key, &val) != napi_ok) return fallback;
  size_t len = 0;
  if (napi_get_value_string_utf8(env, val, nullptr, 0, &len) != napi_ok) return fallback;
  std::string out(len, '\0');
  if (napi_get_value_string_utf8(env, val, out.data(), len + 1, &len) != napi_ok) return fallback;
  return out;
}

napi_value IsSupported(napi_env env, napi_callback_info /*info*/) {
  bool supported = GetGlassEffectViewClass() != nil;
  napi_value result;
  napi_get_boolean(env, supported, &result);
  return result;
}

napi_value GetStatus(napi_env env, napi_callback_info /*info*/) {
  Class glassClass = GetGlassEffectViewClass();
  bool supported = glassClass != nil;
  NSOperatingSystemVersion osVer = [[NSProcessInfo processInfo] operatingSystemVersion];
  std::string versionStr =
      std::to_string(osVer.majorVersion) + "." +
      std::to_string(osVer.minorVersion) + "." +
      std::to_string(osVer.patchVersion);

  napi_value obj;
  napi_create_object(env, &obj);

  napi_value supportedVal;
  napi_get_boolean(env, supported, &supportedVal);
  napi_set_named_property(env, obj, "supported", supportedVal);

  napi_value classNameVal;
  napi_create_string_utf8(env, supported ? "NSGlassEffectView" : "", NAPI_AUTO_LENGTH, &classNameVal);
  napi_set_named_property(env, obj, "className", classNameVal);

  napi_value osVersionVal;
  napi_create_string_utf8(env, versionStr.c_str(), NAPI_AUTO_LENGTH, &osVersionVal);
  napi_set_named_property(env, obj, "osVersion", osVersionVal);

  return obj;
}

napi_value ApplyToWindow(napi_env env, napi_callback_info info) {
  size_t argc = 2;
  napi_value argv[2] = {nullptr, nullptr};
  napi_get_cb_info(env, info, &argc, argv, nullptr, nullptr);

  napi_value falseVal;
  napi_get_boolean(env, false, &falseVal);

  Class glassClass = GetGlassEffectViewClass();
  if (glassClass == nil || argc < 1) {
    return falseVal;
  }

  bool dark = false;
  double cornerRadius = 0.0;
  std::string styleStr = "regular";
  long long variant = -1;
  long long scrim = -1;
  long long subdued = -1;
  bool hasTint = false;
  double tintR = 0.0;
  double tintG = 0.0;
  double tintB = 0.0;
  double tintA = 0.0;
  if (argc >= 2 && argv[1] != nullptr) {
    dark = ReadBoolOption(env, argv[1], "dark", false);
    cornerRadius = ReadDoubleOption(env, argv[1], "cornerRadius", 0.0);
    styleStr = ReadStringOption(env, argv[1], "style", "regular");
    variant = ReadInt64Option(env, argv[1], "variant", -1);
    scrim = ReadInt64Option(env, argv[1], "scrim", -1);
    subdued = ReadInt64Option(env, argv[1], "subdued", -1);
    hasTint = ReadBoolOption(env, argv[1], "hasTint", false);
    tintR = ReadDoubleOption(env, argv[1], "tintR", 0.0);
    tintG = ReadDoubleOption(env, argv[1], "tintG", 0.0);
    tintB = ReadDoubleOption(env, argv[1], "tintB", 0.0);
    tintA = ReadDoubleOption(env, argv[1], "tintA", 0.0);
  }
  NSInteger styleValue = (styleStr == "clear") ? 1 : 0;

  __block bool applied = false;
  __block NSWindow *window = nil;
  __block NSView *contentView = nil;

  // Extract raw handle first on caller thread (Electron main process runs on JS/main thread)
  if (!ExtractWindowAndContentView(env, argv[0], &window, &contentView)) {
    return falseVal;
  }

  RunOnMainSync(^{
    @autoreleasepool {
      if (contentView == nil) return;

      NSRect bounds = [contentView bounds];
      CGFloat initWidth = std::max(0.0, std::min(232.0, static_cast<double>(bounds.size.width)));
      NSRect initialFrame = NSMakeRect(0.0, 0.0, initWidth, bounds.size.height);

      NSView *glassView = FindExistingGlassView(contentView);
      if (glassView == nil) {
        id instance = [[glassClass alloc] initWithFrame:initialFrame];
        if (![instance isKindOfClass:[NSView class]]) return;
        glassView = (NSView *)instance;
        [glassView setIdentifier:kGlassViewIdentifier];
        [glassView setAutoresizingMask:NSViewHeightSizable];
        [contentView addSubview:glassView positioned:NSWindowBelow relativeTo:nil];
      } else {
        [glassView setFrame:initialFrame];
        [glassView setAutoresizingMask:NSViewHeightSizable];
        [glassView removeFromSuperview];
        [contentView addSubview:glassView positioned:NSWindowBelow relativeTo:nil];
      }

      ConfigureGlassViewProperties(
          glassView, styleValue, cornerRadius, variant, scrim, subdued, hasTint, tintR, tintG, tintB, tintA);
      ApplyAppearanceToGlassView(glassView, dark);
      [contentView setNeedsDisplay:YES];
      applied = true;
    }
  });

  napi_value result;
  napi_get_boolean(env, applied, &result);
  return result;
}

napi_value UpdateAppearance(napi_env env, napi_callback_info info) {
  size_t argc = 2;
  napi_value argv[2] = {nullptr, nullptr};
  napi_get_cb_info(env, info, &argc, argv, nullptr, nullptr);

  napi_value falseVal;
  napi_get_boolean(env, false, &falseVal);

  if (GetGlassEffectViewClass() == nil || argc < 2) {
    return falseVal;
  }

  bool dark = false;
  bool updateTint = false;
  bool hasTint = false;
  double tintR = 0.0;
  double tintG = 0.0;
  double tintB = 0.0;
  double tintA = 0.0;

  napi_valuetype argType = napi_undefined;
  if (napi_typeof(env, argv[1], &argType) != napi_ok) {
    return falseVal;
  }
  if (argType == napi_boolean) {
    if (napi_get_value_bool(env, argv[1], &dark) != napi_ok) {
      return falseVal;
    }
  } else if (argType == napi_object) {
    dark = ReadBoolOption(env, argv[1], "dark", false);
    updateTint = true;
    hasTint = ReadBoolOption(env, argv[1], "hasTint", false);
    tintR = ReadDoubleOption(env, argv[1], "tintR", 0.0);
    tintG = ReadDoubleOption(env, argv[1], "tintG", 0.0);
    tintB = ReadDoubleOption(env, argv[1], "tintB", 0.0);
    tintA = ReadDoubleOption(env, argv[1], "tintA", 0.0);
  } else {
    return falseVal;
  }

  __block NSWindow *window = nil;
  __block NSView *contentView = nil;
  if (!ExtractWindowAndContentView(env, argv[0], &window, &contentView)) {
    return falseVal;
  }

  __block bool updated = false;
  RunOnMainSync(^{
    @autoreleasepool {
      NSView *glassView = FindExistingGlassView(contentView);
      if (glassView != nil) {
        ApplyAppearanceToGlassView(glassView, dark);
        if (updateTint) {
          SEL setTintColorSel = NSSelectorFromString(@"setTintColor:");
          if ([glassView respondsToSelector:setTintColorSel]) {
            NSColor *tintColor = hasTint
                ? [NSColor colorWithSRGBRed:tintR green:tintG blue:tintB alpha:tintA]
                : nil;
            ((void (*)(id, SEL, id))objc_msgSend)(glassView, setTintColorSel, tintColor);
          }
        }
        [contentView setNeedsDisplay:YES];
        updated = true;
      }
    }
  });

  napi_value result;
  napi_get_boolean(env, updated, &result);
  return result;
}

napi_value SetGlassVisible(napi_env env, napi_callback_info info) {
  size_t argc = 2;
  napi_value argv[2] = {nullptr, nullptr};
  napi_get_cb_info(env, info, &argc, argv, nullptr, nullptr);

  napi_value falseVal;
  napi_get_boolean(env, false, &falseVal);

  if (GetGlassEffectViewClass() == nil || argc < 2) {
    return falseVal;
  }

  bool visible = true;
  if (napi_get_value_bool(env, argv[1], &visible) != napi_ok) {
    return falseVal;
  }

  __block NSWindow *window = nil;
  __block NSView *contentView = nil;
  if (!ExtractWindowAndContentView(env, argv[0], &window, &contentView)) {
    return falseVal;
  }

  __block bool updated = false;
  RunOnMainSync(^{
    @autoreleasepool {
      NSView *glassView = FindExistingGlassView(contentView);
      if (glassView != nil) {
        [glassView setHidden:(visible ? NO : YES)];
        if (visible) {
          [contentView setNeedsDisplay:YES];
        }
        updated = true;
      }
    }
  });

  napi_value result;
  napi_get_boolean(env, updated, &result);
  return result;
}

napi_value SetGlassFrame(napi_env env, napi_callback_info info) {
  size_t argc = 2;
  napi_value argv[2] = {nullptr, nullptr};
  napi_get_cb_info(env, info, &argc, argv, nullptr, nullptr);

  napi_value falseVal;
  napi_get_boolean(env, false, &falseVal);

  if (GetGlassEffectViewClass() == nil || argc < 2) {
    return falseVal;
  }

  __block NSWindow *window = nil;
  __block NSView *contentView = nil;
  if (!ExtractWindowAndContentView(env, argv[0], &window, &contentView)) {
    return falseVal;
  }

  napi_valuetype rectType = napi_undefined;
  if (napi_typeof(env, argv[1], &rectType) != napi_ok) {
    return falseVal;
  }

  bool hideGlass = (rectType == napi_null || rectType == napi_undefined);
  double x = 0.0;
  double y = 0.0;
  double width = 0.0;
  double height = 0.0;
  double cornerRadius = -1.0;

  if (!hideGlass) {
    if (rectType != napi_object) {
      return falseVal;
    }
    x = std::max(0.0, ReadDoubleOption(env, argv[1], "x", 0.0));
    y = std::max(0.0, ReadDoubleOption(env, argv[1], "y", 0.0));
    width = std::max(0.0, ReadDoubleOption(env, argv[1], "width", 0.0));
    height = std::max(0.0, ReadDoubleOption(env, argv[1], "height", 0.0));
    cornerRadius = ReadDoubleOption(env, argv[1], "cornerRadius", -1.0);
    if (width < 1.0 || height < 1.0) {
      hideGlass = true;
    }
  }

  __block bool updated = false;
  RunOnMainSync(^{
    @autoreleasepool {
      NSView *glassView = FindExistingGlassView(contentView);
      if (glassView == nil) return;

      if (hideGlass) {
        [glassView setHidden:YES];
        updated = true;
        return;
      }

      NSRect bounds = [contentView bounds];
      CGFloat flippedY = [contentView isFlipped]
          ? static_cast<CGFloat>(y)
          : (bounds.size.height - static_cast<CGFloat>(y) - static_cast<CGFloat>(height));
      NSRect targetFrame = NSMakeRect(
          static_cast<CGFloat>(x),
          flippedY,
          static_cast<CGFloat>(width),
          static_cast<CGFloat>(height));

      [glassView setAutoresizingMask:NSViewHeightSizable];
      [glassView setFrame:targetFrame];
      [glassView setHidden:NO];

      if (cornerRadius >= 0.0) {
        SEL setCornerRadiusSel = NSSelectorFromString(@"setCornerRadius:");
        if ([glassView respondsToSelector:setCornerRadiusSel]) {
          ((void (*)(id, SEL, CGFloat))objc_msgSend)(
              glassView, setCornerRadiusSel, static_cast<CGFloat>(cornerRadius));
        } else {
          glassView.wantsLayer = YES;
          glassView.layer.cornerRadius = static_cast<CGFloat>(cornerRadius);
          glassView.layer.masksToBounds = YES;
        }
      }

      [contentView setNeedsDisplay:YES];
      updated = true;
    }
  });

  napi_value result;
  napi_get_boolean(env, updated, &result);
  return result;
}

napi_value Init(napi_env env, napi_value exports) {
  napi_property_descriptor props[] = {
      {"isSupported", nullptr, IsSupported, nullptr, nullptr, nullptr, napi_default, nullptr},
      {"getStatus", nullptr, GetStatus, nullptr, nullptr, nullptr, napi_default, nullptr},
      {"applyToWindow", nullptr, ApplyToWindow, nullptr, nullptr, nullptr, napi_default, nullptr},
      {"updateAppearance", nullptr, UpdateAppearance, nullptr, nullptr, nullptr, napi_default, nullptr},
      {"setGlassVisible", nullptr, SetGlassVisible, nullptr, nullptr, nullptr, napi_default, nullptr},
      {"setGlassFrame", nullptr, SetGlassFrame, nullptr, nullptr, nullptr, napi_default, nullptr},
  };
  napi_define_properties(env, exports, sizeof(props) / sizeof(props[0]), props);
  return exports;
}

}  // namespace

NAPI_MODULE(NODE_GYP_MODULE_NAME, Init)
