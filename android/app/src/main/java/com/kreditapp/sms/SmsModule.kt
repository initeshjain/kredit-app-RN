package com.kreditapp.sms

import android.telephony.SmsManager
import com.facebook.react.bridge.*

class SmsModule(
  reactContext: ReactApplicationContext
) : ReactContextBaseJavaModule(reactContext) {

  override fun getName(): String = "SmsSender"

  @ReactMethod
  fun sendSms(phone: String, message: String, promise: Promise) {
    try {
      SmsManager.getDefault().sendTextMessage(
        phone,
        null,
        message,
        null,
        null
      )
      promise.resolve(true)
    } catch (e: Exception) {
      promise.reject("SMS_ERROR", e)
    }
  }
}
