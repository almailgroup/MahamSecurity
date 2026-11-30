// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'selfie_reminder_setting_model.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

SelfieReminderSettingModel _$SelfieReminderSettingModelFromJson(
  Map<String, dynamic> json,
) => SelfieReminderSettingModel(
  selfieReminderEnabled: json['selfieReminderEnabled'] as bool?,
  selfieReminderCount: (json['selfieReminderCount'] as num?)?.toInt(),
  selfieActionTimeoutMinutes: (json['selfieActionTimeoutMinutes'] as num?)
      ?.toInt(),
  selfieWarningUploadMinutes: (json['selfieWarningUploadMinutes'] as num?)
      ?.toInt(),
  selfieReminderResendCooldownMinutes:
      (json['selfieReminderResendCooldownMinutes'] as num?)?.toInt(),
  siteOverrides: (json['siteOverrides'] as List<dynamic>?)
      ?.map(
        (e) => SelfieReminderSiteOverride.fromJson(e as Map<String, dynamic>),
      )
      .toList(),
);

Map<String, dynamic> _$SelfieReminderSettingModelToJson(
  SelfieReminderSettingModel instance,
) => <String, dynamic>{
  'selfieReminderEnabled': instance.selfieReminderEnabled,
  'selfieReminderCount': instance.selfieReminderCount,
  'selfieActionTimeoutMinutes': instance.selfieActionTimeoutMinutes,
  'selfieWarningUploadMinutes': instance.selfieWarningUploadMinutes,
  'selfieReminderResendCooldownMinutes':
      instance.selfieReminderResendCooldownMinutes,
  'siteOverrides': instance.siteOverrides,
};

SelfieReminderSiteOverride _$SelfieReminderSiteOverrideFromJson(
  Map<String, dynamic> json,
) => SelfieReminderSiteOverride(
  siteId: json['siteId'] as String?,
  selfieReminderEnabled: json['selfieReminderEnabled'] as bool?,
  selfieReminderCount: (json['selfieReminderCount'] as num?)?.toInt(),
  selfieActionTimeoutMinutes: (json['selfieActionTimeoutMinutes'] as num?)
      ?.toInt(),
  selfieWarningUploadMinutes: (json['selfieWarningUploadMinutes'] as num?)
      ?.toInt(),
  selfieReminderResendCooldownMinutes:
      (json['selfieReminderResendCooldownMinutes'] as num?)?.toInt(),
);

Map<String, dynamic> _$SelfieReminderSiteOverrideToJson(
  SelfieReminderSiteOverride instance,
) => <String, dynamic>{
  'siteId': instance.siteId,
  'selfieReminderEnabled': instance.selfieReminderEnabled,
  'selfieReminderCount': instance.selfieReminderCount,
  'selfieActionTimeoutMinutes': instance.selfieActionTimeoutMinutes,
  'selfieWarningUploadMinutes': instance.selfieWarningUploadMinutes,
  'selfieReminderResendCooldownMinutes':
      instance.selfieReminderResendCooldownMinutes,
};
