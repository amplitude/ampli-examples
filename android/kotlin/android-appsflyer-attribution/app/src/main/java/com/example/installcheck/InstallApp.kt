package com.example.installcheck

import android.app.Application
import com.amplitude.android.Amplitude
import com.appsflyer.AppsFlyerLib

class InstallApp : Application() {
    private val user = "install-check-001"
    private var analytics: Amplitude? = null
    private var partner: AppsFlyerLib? = null
    @Volatile private var ready = false
    var started = false
        private set

    override fun onCreate() {
        super.onCreate()
        if (BuildConfig.AMPLITUDE_API_KEY.isBlank() ||
            BuildConfig.APPSFLYER_DEV_KEY.isBlank()) return

        analytics = Amplitude(BuildConfig.AMPLITUDE_API_KEY, this) {
            autocapture = emptySet()
        }.also { it.setUserId(user) }

        partner = AppsFlyerLib.getInstance().also { sdk ->
            sdk.init(BuildConfig.APPSFLYER_DEV_KEY, null, this)
            sdk.registerSessionReadyListener { ready = true }
        }
    }

    fun onLaunch(activity: MainActivity) {
        if (!started) partner?.collectDataFromLauncherActivity(activity)
    }

    // Called only from the button on the main thread.
    fun checkInstall(): String {
        if (started) return "Start requested"
        val amp = analytics ?: return "Set both test keys and rebuild"
        val sdk = partner ?: return "AppsFlyer unavailable"
        val device = amp.getDeviceId()
        val session = amp.sessionId
        if (!ready || device.isNullOrBlank() || session <= 0 ||
            amp.getUserId() != user) return "Waiting. Tap again"

        started = true
        sdk.setCustomerUserId(user)
        sdk.setAdditionalData(mapOf<String, Any>(
            "AmplitudeDeviceId" to device,
            "AmplitudeSessionId" to session
        ))
        amp.track("Install Check Started")
        amp.flush()
        sdk.start()
        return "Start requested"
    }
}
