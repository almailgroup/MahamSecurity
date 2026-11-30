package solutions.maham.di

import dagger.Module
import dagger.Provides
import dagger.hilt.InstallIn
import dagger.hilt.components.SingletonComponent
import dagger.multibindings.Multibinds
import javax.inject.Singleton
import solutions.maham.navigation.AppFeature
import solutions.maham.navigation.FeatureRegistry

/**
 * Collects the features of the app. A feature adds itself with `@Binds @IntoSet` in its own
 * module (see [AppFeature]); nothing in this file changes when one is added.
 */
@Module
@InstallIn(SingletonComponent::class)
abstract class FeaturesModule {

    /** Declared so that the app also builds and runs while no feature is bound. */
    @Multibinds
    abstract fun features(): Set<AppFeature>

    companion object {
        @Provides
        @Singleton
        fun featureRegistry(features: Set<@JvmSuppressWildcards AppFeature>): FeatureRegistry =
            FeatureRegistry.of(features)
    }
}
