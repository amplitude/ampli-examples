plugins {
    id("com.android.application") version "9.2.0"
}
android {
    namespace = "com.example.installcheck"
    compileSdk = 36
    defaultConfig {
        applicationId = System.getenv("TEST_APP_ID") ?: "com.example.installcheck"
        minSdk = 23
        targetSdk = 36
        versionCode = 1
        versionName = "1.0"
        for (name in listOf("AMPLITUDE_API_KEY", "APPSFLYER_DEV_KEY")) {
            val value = System.getenv(name).orEmpty()
            require(value.all { it.isLetterOrDigit() || it in "-_." })
            buildConfigField("String", name, "\"$value\"")
        }
    }
    buildFeatures { buildConfig = true }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
}
dependencies {
    implementation("com.amplitude:analytics-android:1.37.2")
    implementation("com.appsflyer:af-android-sdk:7.0.4")
}
