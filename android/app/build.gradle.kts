import java.util.Properties

plugins {
    alias(libs.plugins.android.application)
    alias(libs.plugins.kotlin.compose)
    alias(libs.plugins.kotlin.serialization)
    alias(libs.plugins.ksp)
    alias(libs.plugins.hilt)
    alias(libs.plugins.google.services)
}

// The Google Maps key is never committed. It comes from MAPS_API_KEY in local.properties, else
// from the Gradle property or the environment variable of that name (a CI secret). Without it
// the site location picker keeps its map-free screen, because the Maps SDK fails at the start
// of a map that has no key.
val mapsApiKey: String = run {
    val local = Properties()
    rootProject.file("local.properties").takeIf { it.isFile }?.inputStream()?.use { local.load(it) }
    local.getProperty("MAPS_API_KEY")
        ?: providers.gradleProperty("MAPS_API_KEY").orNull
        ?: providers.environmentVariable("MAPS_API_KEY").orNull
        ?: ""
}.trim()

android {
    namespace = "solutions.maham"
    compileSdk {
        version = release(37) { minorApiLevel = 1 }
    }

    defaultConfig {
        applicationId = "solutions.maham"
        minSdk = 24
        targetSdk = 36
        versionCode = 100
        versionName = "2.0.0"

        manifestPlaceholders["mapsApiKey"] = mapsApiKey
        buildConfigField("boolean", "HAS_MAPS_KEY", mapsApiKey.isNotEmpty().toString())
    }

    // Server settings per flavour come from android/config/<flavour>.properties, which
    // tools/config/sync_native_config.py writes. Each MAHAM_X entry becomes BuildConfig.X.
    flavorDimensions += "environment"
    productFlavors {
        listOf("dev", "prod").forEach { flavour ->
            create(flavour) {
                dimension = "environment"
                val settings = Properties().apply {
                    rootProject.file("config/$flavour.properties").inputStream().use { load(it) }
                }
                settings.stringPropertyNames().sorted().forEach { key ->
                    buildConfigField("String", key.removePrefix("MAHAM_"), "\"${settings.getProperty(key)}\"")
                }
            }
        }
    }

    buildTypes {
        release {
            isMinifyEnabled = true
            isShrinkResources = true
            proguardFiles(getDefaultProguardFile("proguard-android-optimize.txt"), "proguard-rules.pro")
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
        isCoreLibraryDesugaringEnabled = true
    }

    buildFeatures {
        compose = true
        buildConfig = true
    }

    testOptions {
        // The screen tests run on the JVM with Robolectric and read the app's real strings and icons.
        unitTests.isIncludeAndroidResources = true

        // The screenshot catalogue (ScreenshotCatalogTest) is skipped unless asked for with
        // -Pmaham.screenshots=true. Without the property the test tasks are configured as before.
        val screenshots = providers.gradleProperty("maham.screenshots")
            .orElse(providers.systemProperty("maham.screenshots"))
        val screenshotDir = layout.buildDirectory.dir("screenshots")
        unitTests.all { test ->
            if (screenshots.isPresent) {
                test.systemProperty("maham.screenshots", screenshots.get())
                test.systemProperty("maham.screenshots.dir", screenshotDir.get().asFile.absolutePath)
            }
        }
    }
}

kotlin {
    compilerOptions {
        jvmTarget.set(org.jetbrains.kotlin.gradle.dsl.JvmTarget.JVM_17)
    }
}

dependencies {
    implementation(project(":core"))
    coreLibraryDesugaring(libs.desugar.jdk.libs)

    implementation(libs.androidx.core.ktx)
    implementation(libs.androidx.appcompat)
    implementation(libs.androidx.datastore.preferences)
    implementation(libs.androidx.activity.compose)
    implementation(libs.androidx.lifecycle.runtime.compose)
    implementation(libs.androidx.lifecycle.viewmodel.compose)
    implementation(libs.androidx.navigation.compose)
    implementation(libs.androidx.hilt.navigation.compose)

    implementation(platform(libs.compose.bom))
    implementation(libs.compose.ui)
    implementation(libs.compose.ui.tooling.preview)
    implementation(libs.compose.material3)
    debugImplementation(libs.compose.ui.tooling)

    implementation(libs.coil.compose)
    implementation(libs.coil.network.okhttp)

    implementation(libs.hilt.android)
    ksp(libs.hilt.compiler)

    implementation(libs.kotlinx.coroutines.android)
    implementation(libs.kotlinx.coroutines.play.services)

    implementation(platform(libs.firebase.bom))
    implementation(libs.firebase.messaging)

    implementation(libs.play.services.location)
    implementation(libs.play.services.maps)
    implementation(libs.maps.compose)

    implementation(libs.androidx.camera.camera2)
    implementation(libs.androidx.camera.lifecycle)
    implementation(libs.androidx.camera.view)
    implementation(libs.androidx.camera.mlkit.vision)
    implementation(libs.mlkit.barcode.scanning)
    implementation(libs.mlkit.text.recognition)
    implementation(libs.mlkit.face.detection)
    implementation(libs.zxing.core)
    // Android ships org.json itself; a second copy would shadow the platform classes.
    implementation(libs.socket.io.client) {
        exclude(group = "org.json", module = "json")
    }

    testImplementation(libs.junit)
    testImplementation(libs.kotlinx.coroutines.test)
    testImplementation(platform(libs.compose.bom))
    testImplementation(libs.compose.ui.test.junit4)
    testImplementation(libs.robolectric)
    testImplementation(libs.okhttp.mockwebserver)
}
