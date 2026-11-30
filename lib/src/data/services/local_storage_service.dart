import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:shared_preferences/shared_preferences.dart';

import '../model/user_model.dart';

class LocalStorageService {
  LocalStorageService(this._preferences);

  final SharedPreferencesWithCache _preferences;

  Future<void> clearData() async {
    final showIntro = this.showIntro;
    final languageCode = this.languageCode;
    final notificationStatus = this.notificationStatus;

    await _preferences.clear();

    this.showIntro = showIntro;
    this.languageCode = languageCode;
    this.notificationStatus = notificationStatus;
  }

  bool get showIntro => _preferences.getBool('show_intro') ?? true;

  set showIntro(bool value) {
    _preferences.setBool('show_intro', value);
  }

  String? get languageCode => _preferences.getString('language_code');

  set languageCode(String? value) {
    // if (value == null) {
    //   _preferences.remove('language_code');
    //   return;
    // }
    _preferences.setString('language_code', value ?? 'en');
  }

  bool get notificationStatus => _preferences.getBool('notification_status') ?? true;

  set notificationStatus(bool? value) {
    if (value == null) {
      _preferences.remove('notification_status');
      return;
    }
    _preferences.setBool('notification_status', value);
  }

  bool get autoUnlockStatus => _preferences.getBool('auto_unlock') ?? false;

  set autoUnlockStatus(bool? value) {
    if (value == null) {
      _preferences.remove('auto_unlock');
      return;
    }
    _preferences.setBool('auto_unlock', value);
  }

  String? get sessionToken => _preferences.getString('session_token');

  set sessionToken(String? value) {
    if (value == null) {
      _preferences.remove('session_token');
      return;
    }
    _preferences.setString('session_token', value);
  }

  String? get refreshSessionToken => _preferences.getString('refresh_session_token');

  set refreshSessionToken(String? value) {
    if (value == null) {
      _preferences.remove('refresh_session_token');
      return;
    }
    _preferences.setString('refresh_session_token', value);
  }

  String? get guardId => userData?.guardDetails?.user;

  bool? get userAlreadyCheckIn => _preferences.getBool('user_already_checkIn');

  set userAlreadyCheckIn(bool? value) {
    if (value == null) {
      _preferences.remove('user_already_checkIn');
      return;
    }
    _preferences.setBool('user_already_checkIn', value);
  }

  bool? get isGuardCheckIn => _preferences.getBool('is_guard_check_in');

  set isGuardCheckIn(bool? value) {
    if (value == null) {
      _preferences.remove('is_guard_check_in');
      return;
    }
    _preferences.setBool('is_guard_check_in', value);
  }

  UserData? get userData {
    String? userDataJson = _preferences.getString('user');
    if (userDataJson != null) {
      return UserData.fromJson(jsonDecode(userDataJson) as Map<String, dynamic>);
    }
    return null;
  }

  set userData(UserData? value) {
    if (value == null) {
      _preferences.remove('user');
      return;
    }
    _preferences.setString('user', jsonEncode(value.toJson()));
  }

  List<String>? get rolePermissionList => _preferences.getStringList('rolePermissionList');

  set rolePermissionList(List<String>? value) {
    if (value == null) {
      _preferences.remove('rolePermissionList');
      return;
    }
    _preferences.setStringList('rolePermissionList', value);
  }

  ThemeMode get themeMode {
    final value = _preferences.getString('theme_mode');
    switch (value) {
      case 'dark':
        return ThemeMode.dark;
      case 'system':
        return ThemeMode.system;
      case 'light':
      default:
        return ThemeMode.light; // Default as light
    }
  }

  set themeMode(ThemeMode mode) {
    String modeString;
    switch (mode) {
      case ThemeMode.dark:
        modeString = 'dark';
        break;
      case ThemeMode.system:
        modeString = 'system';
        break;
      case ThemeMode.light:
        modeString = 'light';
    }
    _preferences.setString('theme_mode', modeString);
  }

  String get primaryColorKey => _preferences.getString('primary_color_key') ?? 'themeBlue';

  set primaryColorKey(String value) => _preferences.setString('primary_color_key', value);

  void saveSiteQrData(String siteId, String qrKey, String generatedAt) {
    _preferences.setString('site_qr_key_$siteId', qrKey);
    _preferences.setString('site_qr_date_$siteId', generatedAt);
  }

  String? getSiteQrKey(String siteId) => _preferences.getString('site_qr_key_$siteId');

  String? getSiteQrDate(String siteId) => _preferences.getString('site_qr_date_$siteId');
}
