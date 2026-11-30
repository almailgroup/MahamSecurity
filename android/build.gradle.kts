import org.gradle.api.tasks.compile.JavaCompile
import org.jetbrains.kotlin.gradle.dsl.JvmTarget
import org.jetbrains.kotlin.gradle.tasks.KotlinCompile

allprojects {
    repositories {
        google()
        mavenCentral()
    }
}

val newBuildDir: Directory = rootProject.layout.buildDirectory.dir("../../build").get()
rootProject.layout.buildDirectory.value(newBuildDir)

subprojects {
    val newSubprojectBuildDir: Directory = newBuildDir.dir(project.name)
    project.layout.buildDirectory.value(newSubprojectBuildDir)
}
subprojects {
    // Register before evaluationDependsOn. That call evaluates :app, which
    // evaluates plugin projects, and afterEvaluate cannot be added afterwards.
    afterEvaluate {
        // Flutter plugins such as file_picker still compile Java at the AGP
        // default (11) while this project compiles Kotlin for 17. AGP 9
        // rejects that mismatch.
        extensions.findByName("android")?.let { androidExt ->
            val compileSdk = rootProject.project(":app").extensions.findByName("android")?.let { appAndroid ->
                appAndroid.javaClass.methods.firstOrNull { it.name == "getCompileSdk" && it.parameterCount == 0 }
                    ?.invoke(appAndroid) as? Int
            } ?: 36
            androidExt.javaClass.methods
                .firstOrNull { it.name == "setCompileSdk" && it.parameterCount == 1 }
                ?.invoke(androidExt, compileSdk)
            androidExt.javaClass.methods
                .firstOrNull { it.name == "setCompileSdkVersion" && it.parameterCount == 1 && it.parameterTypes[0] == Int::class.javaPrimitiveType }
                ?.invoke(androidExt, compileSdk)

            val compileOptions = androidExt.javaClass.getMethod("getCompileOptions").invoke(androidExt)
            val java17 = JavaVersion.VERSION_17
            compileOptions.javaClass
                .getMethod("setSourceCompatibility", JavaVersion::class.java)
                .invoke(compileOptions, java17)
            compileOptions.javaClass
                .getMethod("setTargetCompatibility", JavaVersion::class.java)
                .invoke(compileOptions, java17)
        }

        tasks.withType<JavaCompile>().configureEach {
            sourceCompatibility = JavaVersion.VERSION_17.toString()
            targetCompatibility = JavaVersion.VERSION_17.toString()
        }

        tasks.withType<KotlinCompile>().configureEach {
            compilerOptions.jvmTarget.set(JvmTarget.JVM_17)
        }
    }

    project.evaluationDependsOn(":app")
}

tasks.register<Delete>("clean") {
    delete(rootProject.layout.buildDirectory)
}
