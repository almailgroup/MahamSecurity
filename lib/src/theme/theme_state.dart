import 'package:equatable/equatable.dart';
import 'package:flutter/material.dart';

class ThemeState extends Equatable {
  final Brightness brightness;
  final ThemeMode themeMode;
  final String selectedThemeColor;

  const ThemeState({required this.themeMode, this.brightness = Brightness.dark, this.selectedThemeColor = 'themeBlue'});

  @override
  List<Object?> get props => [themeMode, brightness, selectedThemeColor];

  bool get isDarkTheme => themeMode == ThemeMode.dark || brightness == Brightness.dark;

  ThemeState copyWith({ThemeMode? themeMode, Brightness? brightness, String? selectedThemeColor}) {
    return ThemeState(
      themeMode: themeMode ?? this.themeMode,
      brightness: brightness ?? this.brightness,
      selectedThemeColor: selectedThemeColor ?? this.selectedThemeColor,
    );
  }
}
