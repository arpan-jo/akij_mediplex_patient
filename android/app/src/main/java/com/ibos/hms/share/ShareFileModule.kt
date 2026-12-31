package com.ibos.hms.share

import android.content.ClipData
import android.content.Intent
import androidx.core.content.FileProvider
import com.facebook.react.ReactPackage
import com.facebook.react.bridge.NativeModule
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.uimanager.ViewManager
import java.io.File

/**
 * Hands one file to the phone's share list: `NativeModules.MediplexShareFile.share(path, mimeType, title)`.
 * React Native's own Share sends only text on Android.
 */
class ShareFileModule(reactContext: ReactApplicationContext) : ReactContextBaseJavaModule(reactContext) {

  override fun getName(): String = NAME

  @ReactMethod
  fun share(path: String?, mimeType: String?, title: String?, promise: Promise) {
    try {
      val file = File(path.orEmpty().removePrefix("file://"))
      if (!file.isFile) {
        promise.reject("E_NO_FILE", "The file to share does not exist.")
        return
      }
      val context = reactApplicationContext
      // react-native-blob-util's provider, which already covers the app's cache folder.
      val uri = FileProvider.getUriForFile(context, "${context.packageName}.provider", file)
      val send = Intent(Intent.ACTION_SEND).apply {
        type = mimeType?.takeIf { it.isNotBlank() } ?: "application/octet-stream"
        putExtra(Intent.EXTRA_STREAM, uri)
        // The chooser passes the read permission on only for what the clip data names.
        clipData = ClipData.newRawUri(file.name, uri)
        addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
      }
      val chooser = Intent.createChooser(send, title)
      val activity = context.currentActivity
      if (activity != null) {
        activity.startActivity(chooser)
      } else {
        context.startActivity(chooser.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
      }
      promise.resolve(true)
    } catch (e: Exception) {
      promise.reject("E_SHARE", e.message, e)
    }
  }

  companion object {
    const val NAME = "MediplexShareFile"
  }
}

class ShareFilePackage : ReactPackage {
  // Plain ReactPackage: loaded through the TurboModule interop layer, on by default in the New Architecture.
  @Suppress("OVERRIDE_DEPRECATION")
  override fun createNativeModules(reactContext: ReactApplicationContext): List<NativeModule> =
    listOf(ShareFileModule(reactContext))

  override fun createViewManagers(reactContext: ReactApplicationContext): List<ViewManager<*, *>> = emptyList()
}
