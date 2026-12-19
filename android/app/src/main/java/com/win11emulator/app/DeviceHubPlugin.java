package com.win11emulator.app;

import android.app.Activity;
import android.app.role.RoleManager;
import android.app.WallpaperManager;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.content.pm.ResolveInfo;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.media.AudioManager;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import android.util.Base64;

import androidx.activity.result.ActivityResult;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "DeviceHub")
public class DeviceHubPlugin extends Plugin {
    private static final int MAX_WALLPAPER_BYTES = 12 * 1024 * 1024;

    private boolean isHomeDefault() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            RoleManager roleManager = (RoleManager) getContext().getSystemService(Context.ROLE_SERVICE);
            return roleManager != null && roleManager.isRoleAvailable(RoleManager.ROLE_HOME) && roleManager.isRoleHeld(RoleManager.ROLE_HOME);
        }
        Intent homeIntent = new Intent(Intent.ACTION_MAIN);
        homeIntent.addCategory(Intent.CATEGORY_HOME);
        homeIntent.addCategory(Intent.CATEGORY_DEFAULT);
        ResolveInfo resolved = getContext().getPackageManager().resolveActivity(homeIntent, PackageManager.MATCH_DEFAULT_ONLY);
        return resolved != null && resolved.activityInfo != null && getContext().getPackageName().equals(resolved.activityInfo.packageName);
    }

    @PluginMethod
    public void getHomeStatus(PluginCall call) {
        JSObject result = new JSObject();
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            RoleManager roleManager = (RoleManager) getContext().getSystemService(Context.ROLE_SERVICE);
            boolean available = roleManager != null && roleManager.isRoleAvailable(RoleManager.ROLE_HOME);
            result.put("supported", available);
            result.put("isDefault", available && isHomeDefault());
        } else {
            result.put("supported", true);
            result.put("isDefault", isHomeDefault());
            result.put("requiresSettings", true);
        }
        call.resolve(result);
    }

    @PluginMethod
    public void requestHomeRole(PluginCall call) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            RoleManager roleManager = (RoleManager) getContext().getSystemService(Context.ROLE_SERVICE);
            if (roleManager == null || !roleManager.isRoleAvailable(RoleManager.ROLE_HOME)) {
                call.reject("This Android version does not provide a Home role picker.");
                return;
            }
            if (roleManager.isRoleHeld(RoleManager.ROLE_HOME)) {
                JSObject result = new JSObject();
                result.put("isDefault", true);
                call.resolve(result);
                return;
            }
            startActivityForResult(call, roleManager.createRequestRoleIntent(RoleManager.ROLE_HOME), "homeRoleResult");
            return;
        }

        if (isHomeDefault()) {
            JSObject result = new JSObject();
            result.put("isDefault", true);
            call.resolve(result);
            return;
        }
        try {
            getActivity().startActivity(new Intent(Settings.ACTION_HOME_SETTINGS));
            JSObject result = new JSObject();
            result.put("isDefault", false);
            result.put("openedSettings", true);
            call.resolve(result);
        } catch (Exception exception) {
            call.reject("Could not open Android Home settings.", exception);
        }
    }

    @ActivityCallback
    private void homeRoleResult(PluginCall call, ActivityResult activityResult) {
        JSObject result = new JSObject();
        boolean isDefault = isHomeDefault();
        result.put("isDefault", isDefault);
        result.put("accepted", activityResult.getResultCode() == Activity.RESULT_OK);
        call.resolve(result);
    }

    @PluginMethod
    public void setHomeWallpaper(PluginCall call) {
        String encoded = call.getString("pngBase64");
        if (encoded == null || encoded.isEmpty()) {
            call.reject("A PNG wallpaper image is required.");
            return;
        }
        if (encoded.length() > (MAX_WALLPAPER_BYTES * 4L / 3L) + 16) {
            call.reject("The wallpaper image is too large. Try a smaller image.");
            return;
        }

        Bitmap bitmap = null;
        try {
            byte[] bytes = Base64.decode(encoded, Base64.DEFAULT);
            if (bytes.length > MAX_WALLPAPER_BYTES) {
                call.reject("The wallpaper image is too large. Try a smaller image.");
                return;
            }
            bitmap = BitmapFactory.decodeByteArray(bytes, 0, bytes.length);
            if (bitmap == null) {
                call.reject("The provided image could not be decoded.");
                return;
            }
            WallpaperManager wallpaperManager = WallpaperManager.getInstance(getContext());
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
                wallpaperManager.setBitmap(bitmap, null, true, WallpaperManager.FLAG_SYSTEM);
            } else {
                wallpaperManager.setBitmap(bitmap);
            }
            JSObject result = new JSObject();
            result.put("applied", true);
            result.put("target", "home");
            call.resolve(result);
        } catch (Exception exception) {
            call.reject("Android could not apply the home-screen wallpaper.", exception);
        } finally {
            if (bitmap != null && !bitmap.isRecycled()) bitmap.recycle();
        }
    }

    @PluginMethod
    public void openSystemSettings(PluginCall call) {
        String page = call.getString("page", "system");
        String action;
        switch (page) {
            case "wifi":
                action = Settings.ACTION_WIFI_SETTINGS;
                break;
            case "bluetooth":
                action = Settings.ACTION_BLUETOOTH_SETTINGS;
                break;
            case "display":
                action = Settings.ACTION_DISPLAY_SETTINGS;
                break;
            case "location":
                action = Settings.ACTION_LOCATION_SOURCE_SETTINGS;
                break;
            case "apps":
                action = Settings.ACTION_APPLICATION_DETAILS_SETTINGS;
                break;
            case "home":
                action = Settings.ACTION_HOME_SETTINGS;
                break;
            default:
                action = Settings.ACTION_SETTINGS;
                break;
        }
        try {
            Intent intent = new Intent(action);
            if ("apps".equals(page)) intent.setData(Uri.fromParts("package", getContext().getPackageName(), null));
            getActivity().startActivity(intent);
            JSObject result = new JSObject();
            result.put("opened", true);
            call.resolve(result);
        } catch (Exception exception) {
            call.reject("Could not open Android settings.", exception);
        }
    }

    @PluginMethod
    public void getWindowBrightness(PluginCall call) {
        try {
            float value = getActivity().getWindow().getAttributes().screenBrightness;
            JSObject result = new JSObject();
            result.put("value", value < 0 ? null : Math.round(value * 100));
            call.resolve(result);
        } catch (Exception exception) {
            call.reject("Could not read this app window's brightness override.", exception);
        }
    }

    @PluginMethod
    public void setWindowBrightness(PluginCall call) {
        Double value = call.getDouble("value");
        if (value == null || value < 0 || value > 1) {
            call.reject("Brightness must be a number from 0 to 1.");
            return;
        }
        try {
            android.view.Window window = getActivity().getWindow();
            android.view.WindowManager.LayoutParams attributes = window.getAttributes();
            attributes.screenBrightness = value.floatValue();
            window.setAttributes(attributes);
            call.resolve();
        } catch (Exception exception) {
            call.reject("Could not change the brightness for this app window.", exception);
        }
    }

    @PluginMethod
    public void resetWindowBrightness(PluginCall call) {
        try {
            android.view.Window window = getActivity().getWindow();
            android.view.WindowManager.LayoutParams attributes = window.getAttributes();
            attributes.screenBrightness = android.view.WindowManager.LayoutParams.BRIGHTNESS_OVERRIDE_NONE;
            window.setAttributes(attributes);
            call.resolve();
        } catch (Exception exception) {
            call.reject("Could not restore the system brightness for this app window.", exception);
        }
    }

    @PluginMethod
    public void getMediaVolume(PluginCall call) {
        try {
            AudioManager audioManager = (AudioManager) getContext().getSystemService(Context.AUDIO_SERVICE);
            int maximum = audioManager.getStreamMaxVolume(AudioManager.STREAM_MUSIC);
            int current = audioManager.getStreamVolume(AudioManager.STREAM_MUSIC);
            JSObject result = new JSObject();
            result.put("value", maximum == 0 ? 0 : Math.round((current * 100f) / maximum));
            result.put("maximum", maximum);
            call.resolve(result);
        } catch (Exception exception) {
            call.reject("Could not read the phone's media volume.", exception);
        }
    }

    @PluginMethod
    public void setMediaVolume(PluginCall call) {
        Integer value = call.getInt("value");
        if (value == null || value < 0 || value > 100) {
            call.reject("Media volume must be from 0 to 100.");
            return;
        }
        try {
            AudioManager audioManager = (AudioManager) getContext().getSystemService(Context.AUDIO_SERVICE);
            int maximum = audioManager.getStreamMaxVolume(AudioManager.STREAM_MUSIC);
            int target = Math.round(maximum * (value / 100f));
            audioManager.setStreamVolume(AudioManager.STREAM_MUSIC, target, 0);
            JSObject result = new JSObject();
            result.put("value", value);
            result.put("maximum", maximum);
            call.resolve(result);
        } catch (Exception exception) {
            call.reject("Could not change media volume. Android may restrict this device control.", exception);
        }
    }
}
