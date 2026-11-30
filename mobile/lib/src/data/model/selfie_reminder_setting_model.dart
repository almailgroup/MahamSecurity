import 'package:equatable/equatable.dart';
import 'package:json_annotation/json_annotation.dart';

part 'selfie_reminder_setting_model.g.dart';

@JsonSerializable()
class SelfieReminderSettingModel extends Equatable {
  final bool? selfieReminderEnabled;
  final int? selfieReminderCount;
  final int? selfieActionTimeoutMinutes;
  final int? selfieWarningUploadMinutes;
  final int? selfieReminderResendCooldownMinutes;
  final List<SelfieReminderSiteOverride>? siteOverrides;

  const SelfieReminderSettingModel({
    this.selfieReminderEnabled,
    this.selfieReminderCount,
    this.selfieActionTimeoutMinutes,
    this.selfieWarningUploadMinutes,
    this.selfieReminderResendCooldownMinutes,
    this.siteOverrides,
  });

  factory SelfieReminderSettingModel.fromJson(Map<String, dynamic> json) => _$SelfieReminderSettingModelFromJson(json);
  Map<String, dynamic> toJson() => _$SelfieReminderSettingModelToJson(this);

  @override
  List<Object?> get props => [
        selfieReminderEnabled,
        selfieReminderCount,
        selfieActionTimeoutMinutes,
        selfieWarningUploadMinutes,
        selfieReminderResendCooldownMinutes,
        siteOverrides,
      ];
}

@JsonSerializable()
class SelfieReminderSiteOverride extends Equatable {
  final String? siteId;
  final bool? selfieReminderEnabled;
  final int? selfieReminderCount;
  final int? selfieActionTimeoutMinutes;
  final int? selfieWarningUploadMinutes;
  final int? selfieReminderResendCooldownMinutes;

  const SelfieReminderSiteOverride({
    this.siteId,
    this.selfieReminderEnabled,
    this.selfieReminderCount,
    this.selfieActionTimeoutMinutes,
    this.selfieWarningUploadMinutes,
    this.selfieReminderResendCooldownMinutes,
  });

  SelfieReminderSiteOverride copyWith({
    String? siteId,
    bool? selfieReminderEnabled,
    int? selfieReminderCount,
    int? selfieActionTimeoutMinutes,
    int? selfieWarningUploadMinutes,
    int? selfieReminderResendCooldownMinutes,
  }) {
    return SelfieReminderSiteOverride(
      siteId: siteId ?? this.siteId,
      selfieReminderEnabled: selfieReminderEnabled ?? this.selfieReminderEnabled,
      selfieReminderCount: selfieReminderCount ?? this.selfieReminderCount,
      selfieActionTimeoutMinutes: selfieActionTimeoutMinutes ?? this.selfieActionTimeoutMinutes,
      selfieWarningUploadMinutes: selfieWarningUploadMinutes ?? this.selfieWarningUploadMinutes,
      selfieReminderResendCooldownMinutes:
          selfieReminderResendCooldownMinutes ?? this.selfieReminderResendCooldownMinutes,
    );
  }

  factory SelfieReminderSiteOverride.fromJson(Map<String, dynamic> json) => _$SelfieReminderSiteOverrideFromJson(json);
  Map<String, dynamic> toJson() => _$SelfieReminderSiteOverrideToJson(this);

  @override
  List<Object?> get props => [
        siteId,
        selfieReminderEnabled,
        selfieReminderCount,
        selfieActionTimeoutMinutes,
        selfieWarningUploadMinutes,
        selfieReminderResendCooldownMinutes,
      ];
}
