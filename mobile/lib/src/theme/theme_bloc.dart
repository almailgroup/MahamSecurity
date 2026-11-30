import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:security_saas/src/data/data.dart';

import 'theme_event.dart';
import 'theme_state.dart';

export 'theme_event.dart';
export 'theme_state.dart';

class ThemeBloc extends Bloc<ThemeEvent, ThemeState> {
  ThemeBloc({ThemeMode? themeMode, String? selectedThemeColor, required CommonRepository commonRepository})
    : _commonRepository = commonRepository,
      super(
        ThemeState(themeMode: themeMode ?? ThemeMode.system, selectedThemeColor: selectedThemeColor ?? 'themeBlue'),
      ) {
    on<ThemeChanged>(_onThemeChanged);
    on<ThemeUpdated>(_onThemeUpdated);
    on<ThemeColorChanged>(_onThemeColorChanged);
    if (themeMode == ThemeMode.system) {
      Timer.run(_onPlatformBrightnessChanged);
      WidgetsBinding.instance.platformDispatcher.onPlatformBrightnessChanged = _onPlatformBrightnessChanged;
    }
  }

  final CommonRepository _commonRepository;

  void _onPlatformBrightnessChanged() {
    add(ThemeUpdated(brightness: WidgetsBinding.instance.platformDispatcher.platformBrightness));
  }

  void _onThemeChanged(ThemeChanged event, Emitter<ThemeState> emit) {
    Brightness? brightness;
    switch (event.themeMode) {
      case ThemeMode.system:
        if (state.themeMode != ThemeMode.system) {
          WidgetsBinding.instance.platformDispatcher.onPlatformBrightnessChanged = _onPlatformBrightnessChanged;
        }
        brightness = WidgetsBinding.instance.platformDispatcher.platformBrightness;
        break;
      case ThemeMode.light:
        if (state.themeMode == ThemeMode.system) {
          WidgetsBinding.instance.platformDispatcher.onPlatformBrightnessChanged = null;
        }
        brightness = Brightness.light;
        break;
      case ThemeMode.dark:
        if (state.themeMode == ThemeMode.system) {
          WidgetsBinding.instance.platformDispatcher.onPlatformBrightnessChanged = null;
        }
        brightness = Brightness.dark;
        break;
    }
    _commonRepository.updateThemeMode(event.themeMode);
    emit(state.copyWith(themeMode: event.themeMode, brightness: brightness));
  }

  void _onThemeUpdated(ThemeUpdated event, Emitter<ThemeState> emit) {
    emit(state.copyWith(brightness: event.brightness));
  }

  FutureOr<void> _onThemeColorChanged(ThemeColorChanged event, Emitter<ThemeState> emit) async {
    _commonRepository.updatePrimaryColorKey(event.colorKey);
    emit(state.copyWith(selectedThemeColor: event.colorKey));
  }
}
