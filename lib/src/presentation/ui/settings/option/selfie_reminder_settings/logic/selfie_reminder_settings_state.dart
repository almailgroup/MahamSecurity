import 'package:equatable/equatable.dart';
import 'package:formz/formz.dart';
import 'package:security_saas/src/core/base/progress_status.dart';
import 'package:security_saas/src/data/model/selfie_reminder_setting_model.dart';
import 'package:security_saas/src/data/model/site_list_model.dart';
import 'package:security_saas/src/utils/form_inputs.dart';

final class SelfieReminderSettingsState extends Equatable with FormzMixin {
  final bool selfieReminderEnabled;
  final ExtraInput selfieReminderCount;
  final ExtraInput selfieActionTimeoutMinutes;
  final ExtraInput selfieWarningUploadMinutes;
  final ExtraInput selfieResendCooldownMinutes;
  final List<SelfieReminderSiteOverride> siteOverrides;
  final List<SiteData> sites;
  final ProgressStatus<bool>? saveStatus;
  final ProgressStatus<bool>? loadStatus;

  const SelfieReminderSettingsState({
    this.selfieReminderEnabled = false,
    this.selfieReminderCount = const ExtraInput.pure(),
    this.selfieActionTimeoutMinutes = const ExtraInput.pure(),
    this.selfieWarningUploadMinutes = const ExtraInput.pure(),
    this.selfieResendCooldownMinutes = const ExtraInput.pure(),
    this.siteOverrides = const [],
    this.sites = const [],
    this.saveStatus,
    this.loadStatus,
  });

  @override
  List<Object?> get props => [
        selfieReminderEnabled,
        selfieReminderCount,
        selfieActionTimeoutMinutes,
        selfieWarningUploadMinutes,
        selfieResendCooldownMinutes,
        siteOverrides,
        sites,
        saveStatus,
        loadStatus,
      ];

  @override
  List<FormzInput<Object, Object?>> get inputs => [
        if (selfieReminderEnabled) ...[
          selfieReminderCount,
          selfieActionTimeoutMinutes,
          selfieWarningUploadMinutes,
          selfieResendCooldownMinutes,
        ],
      ];

  bool get isSiteOverridesValid {
    for (final override in siteOverrides) {
      if (override.selfieReminderEnabled == true) {
        final count = override.selfieReminderCount ?? 0;
        final timeout = override.selfieActionTimeoutMinutes ?? 0;
        final warning = override.selfieWarningUploadMinutes ?? 0;
        final cooldown = override.selfieReminderResendCooldownMinutes ?? 0;
        if (count < 1 || timeout < 3 || timeout > 120 || warning < 3 || warning > 120 || cooldown < 1 || cooldown > 1440) {
          return false;
        }
      }
    }
    return true;
  }

  @override
  bool get isValid => super.isValid && isSiteOverridesValid;

  SelfieReminderSettingsState copyWith({
    bool? selfieReminderEnabled,
    ExtraInput? selfieReminderCount,
    ExtraInput? selfieActionTimeoutMinutes,
    ExtraInput? selfieWarningUploadMinutes,
    ExtraInput? selfieResendCooldownMinutes,
    List<SelfieReminderSiteOverride>? siteOverrides,
    List<SiteData>? sites,
    ProgressStatus<bool>? saveStatus,
    ProgressStatus<bool>? loadStatus,
  }) {
    return SelfieReminderSettingsState(
      selfieReminderEnabled: selfieReminderEnabled ?? this.selfieReminderEnabled,
      selfieReminderCount: selfieReminderCount ?? this.selfieReminderCount,
      selfieActionTimeoutMinutes: selfieActionTimeoutMinutes ?? this.selfieActionTimeoutMinutes,
      selfieWarningUploadMinutes: selfieWarningUploadMinutes ?? this.selfieWarningUploadMinutes,
      selfieResendCooldownMinutes: selfieResendCooldownMinutes ?? this.selfieResendCooldownMinutes,
      siteOverrides: siteOverrides ?? this.siteOverrides,
      sites: sites ?? this.sites,
      saveStatus: saveStatus ?? this.saveStatus,
      loadStatus: loadStatus ?? this.loadStatus,
    );
  }
}
