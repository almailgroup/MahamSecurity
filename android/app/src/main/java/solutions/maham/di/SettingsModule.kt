package solutions.maham.di

import android.content.Context
import dagger.Module
import dagger.Provides
import dagger.hilt.InstallIn
import dagger.hilt.android.qualifiers.ApplicationContext
import dagger.hilt.components.SingletonComponent
import javax.inject.Singleton
import solutions.maham.core.network.LanguageProvider
import solutions.maham.core.settings.IntroFlag
import solutions.maham.core.settings.LanguageManager
import solutions.maham.core.settings.LocaleApplier
import solutions.maham.core.settings.ThemeApplier
import solutions.maham.core.settings.ThemeManager
import solutions.maham.core.storage.PreferenceStore
import solutions.maham.platform.AppCompatLocaleApplier
import solutions.maham.platform.AppCompatThemeApplier

@Module
@InstallIn(SingletonComponent::class)
object SettingsModule {

    @Provides
    @Singleton
    fun localeApplier(): LocaleApplier = AppCompatLocaleApplier()

    @Provides
    @Singleton
    fun themeApplier(@ApplicationContext context: Context): ThemeApplier = AppCompatThemeApplier(context)

    @Provides
    @Singleton
    fun languageManager(store: PreferenceStore, applier: LocaleApplier): LanguageManager =
        LanguageManager(store, applier)

    /** The `lang` header follows the language the user chose in the app. */
    @Provides
    fun languageProvider(languageManager: LanguageManager): LanguageProvider = languageManager

    @Provides
    @Singleton
    fun themeManager(store: PreferenceStore, applier: ThemeApplier): ThemeManager = ThemeManager(store, applier)

    @Provides
    @Singleton
    fun introFlag(store: PreferenceStore): IntroFlag = IntroFlag(store)
}
