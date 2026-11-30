import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:security_saas/src/core/base/base_bloc.dart';
import 'package:security_saas/src/core/base/loading_handler.dart';
import 'package:security_saas/src/core/base/progress_status.dart';
import 'package:security_saas/src/data/model/selfie_reminder_setting_model.dart';
import 'package:security_saas/src/data/model/site_list_model.dart';
import 'package:security_saas/src/data/repository/company_repository.dart';
import 'package:security_saas/src/data/repository/setting_repository.dart';
import 'package:security_saas/src/utils/form_inputs.dart';

import 'selfie_reminder_settings_event.dart';
import 'selfie_reminder_settings_state.dart';

base class SelfieReminderSettingsBloc extends BaseBloc<SelfieReminderSettingsEvent, SelfieReminderSettingsState> {
  final SettingRepository _settingRepository;
  final CompanyRepository _companyRepository;
  final LoadingHandler _loadingHandler;

  SelfieReminderSettingsBloc({
    required SettingRepository settingRepository,
    required CompanyRepository companyRepository,
    required LoadingHandler loadingHandler,
  })  : _settingRepository = settingRepository,
        _companyRepository = companyRepository,
        _loadingHandler = loadingHandler,
        super(const SelfieReminderSettingsState()) {
    on<LoadSettingsEvent>(_onLoadSettings);
    on<ToggleCompanyReminderEvent>(_onToggleCompanyReminder);
    on<ChangeCompanyReminderCountEvent>(_onChangeCompanyReminderCount);
    on<ChangeCompanyActionTimeoutEvent>(_onChangeCompanyActionTimeout);
    on<ChangeCompanyWarningUploadEvent>(_onChangeCompanyWarningUpload);
    on<ChangeCompanyResendCooldownEvent>(_onChangeCompanyResendCooldown);
    on<AddSiteOverrideEvent>(_onAddSiteOverride);
    on<RemoveSiteOverrideEvent>(_onRemoveSiteOverride);
    on<ToggleSiteOverrideReminderEvent>(_onToggleSiteOverrideReminder);
    on<ChangeSiteOverrideReminderCountEvent>(_onChangeSiteOverrideReminderCount);
    on<ChangeSiteOverrideActionTimeoutEvent>(_onChangeSiteOverrideActionTimeout);
    on<ChangeSiteOverrideWarningUploadEvent>(_onChangeSiteOverrideWarningUpload);
    on<ChangeSiteOverrideResendCooldownEvent>(_onChangeSiteOverrideResendCooldown);
    on<SaveSettingsEvent>(_onSaveSettings);
  }

  Future<void> _onLoadSettings(LoadSettingsEvent event, Emitter<SelfieReminderSettingsState> emit) async {
    emit(state.copyWith(loadStatus: const ProgressStatus.processing()));
    try {
      final responses = await Future.wait([
        _settingRepository.getSelfieReminderSetting(),
        _companyRepository.getSiteList(page: 0, limit: 0),
      ]);

      final setting = responses[0] as SelfieReminderSettingModel;
      final sitesList = responses[1] as List<SiteData>; 

      emit(
        state.copyWith(
          loadStatus: const ProgressStatus.success(true),
          selfieReminderEnabled: setting.selfieReminderEnabled ?? false,
          selfieReminderCount: ExtraInput.dirty('${setting.selfieReminderCount ?? 0}', minLength: 1, minNumericValue: 1, maxNumericValue: 20, isMinutes: false),
          selfieActionTimeoutMinutes: ExtraInput.dirty('${setting.selfieActionTimeoutMinutes ?? 0}', minLength: 1, minNumericValue: 3, maxNumericValue: 120, isMinutes: true),
          selfieWarningUploadMinutes: ExtraInput.dirty('${setting.selfieWarningUploadMinutes ?? 15}', minLength: 1, minNumericValue: 3, maxNumericValue: 120, isMinutes: true),
          selfieResendCooldownMinutes: ExtraInput.dirty('${setting.selfieReminderResendCooldownMinutes ?? 30}', minLength: 1, minNumericValue: 1, maxNumericValue: 1440, isMinutes: true),
          siteOverrides: (setting.siteOverrides ?? [])
              .map(
                (override) => override.copyWith(
                  selfieWarningUploadMinutes: override.selfieWarningUploadMinutes ?? 15,
                  selfieReminderResendCooldownMinutes: override.selfieReminderResendCooldownMinutes ?? 30,
                ),
              )
              .toList(),
          sites: sitesList,
        ),
      );
    } catch (e, st) {
      emit(state.copyWith(loadStatus: ProgressStatus.failed(e)));
      handleError(e, st);
    }
  }

  void _onToggleCompanyReminder(ToggleCompanyReminderEvent event, Emitter<SelfieReminderSettingsState> emit) {
    emit(state.copyWith(selfieReminderEnabled: event.enabled));
  }

  void _onChangeCompanyReminderCount(ChangeCompanyReminderCountEvent event, Emitter<SelfieReminderSettingsState> emit) {
    emit(state.copyWith(selfieReminderCount: ExtraInput.dirty(event.count, minLength: 1, minNumericValue: 1, maxNumericValue: 20, isMinutes: false)));
  }

  void _onChangeCompanyActionTimeout(ChangeCompanyActionTimeoutEvent event, Emitter<SelfieReminderSettingsState> emit) {
    emit(state.copyWith(selfieActionTimeoutMinutes: ExtraInput.dirty(event.timeout, minLength: 1, minNumericValue: 3, maxNumericValue: 120, isMinutes: true)));
  }

  void _onChangeCompanyWarningUpload(ChangeCompanyWarningUploadEvent event, Emitter<SelfieReminderSettingsState> emit) {
    emit(state.copyWith(selfieWarningUploadMinutes: ExtraInput.dirty(event.minutes, minLength: 1, minNumericValue: 3, maxNumericValue: 120, isMinutes: true)));
  }

  void _onChangeCompanyResendCooldown(ChangeCompanyResendCooldownEvent event, Emitter<SelfieReminderSettingsState> emit) {
    emit(state.copyWith(selfieResendCooldownMinutes: ExtraInput.dirty(event.minutes, minLength: 1, minNumericValue: 1, maxNumericValue: 1440, isMinutes: true)));
  }

  void _onAddSiteOverride(AddSiteOverrideEvent event, Emitter<SelfieReminderSettingsState> emit) {
    if (state.siteOverrides.any((o) => o.siteId == event.site.id)) return;

    final newOverride = SelfieReminderSiteOverride(
      siteId: event.site.id,
      selfieReminderEnabled: state.selfieReminderEnabled,
      selfieReminderCount: int.tryParse(state.selfieReminderCount.value) ?? 0,
      selfieActionTimeoutMinutes: int.tryParse(state.selfieActionTimeoutMinutes.value) ?? 0,
      selfieWarningUploadMinutes: int.tryParse(state.selfieWarningUploadMinutes.value) ?? 15,
      selfieReminderResendCooldownMinutes: int.tryParse(state.selfieResendCooldownMinutes.value) ?? 30,
    );

    emit(state.copyWith(siteOverrides: [...state.siteOverrides, newOverride]));
  }

  void _onRemoveSiteOverride(RemoveSiteOverrideEvent event, Emitter<SelfieReminderSettingsState> emit) {
    final newOverrides = state.siteOverrides.where((o) => o.siteId != event.siteId).toList();
    emit(state.copyWith(siteOverrides: newOverrides));
  }

  void _onToggleSiteOverrideReminder(ToggleSiteOverrideReminderEvent event, Emitter<SelfieReminderSettingsState> emit) {
    final newOverrides = state.siteOverrides.map((o) {
      if (o.siteId == event.siteId) {
        return o.copyWith(selfieReminderEnabled: event.enabled);
      }
      return o;
    }).toList();
    emit(state.copyWith(siteOverrides: newOverrides));
  }

  void _onChangeSiteOverrideReminderCount(ChangeSiteOverrideReminderCountEvent event, Emitter<SelfieReminderSettingsState> emit) {
    final count = int.tryParse(event.count) ?? 0;
    final newOverrides = state.siteOverrides.map((o) {
      if (o.siteId == event.siteId) {
        return o.copyWith(selfieReminderCount: count);
      }
      return o;
    }).toList();
    emit(state.copyWith(siteOverrides: newOverrides));
  }

  void _onChangeSiteOverrideActionTimeout(ChangeSiteOverrideActionTimeoutEvent event, Emitter<SelfieReminderSettingsState> emit) {
    final timeout = int.tryParse(event.timeout) ?? 0;
    final newOverrides = state.siteOverrides.map((o) {
      if (o.siteId == event.siteId) {
        return o.copyWith(selfieActionTimeoutMinutes: timeout);
      }
      return o;
    }).toList();
    emit(state.copyWith(siteOverrides: newOverrides));
  }

  void _onChangeSiteOverrideWarningUpload(ChangeSiteOverrideWarningUploadEvent event, Emitter<SelfieReminderSettingsState> emit) {
    final minutes = int.tryParse(event.minutes) ?? 0;
    final newOverrides = state.siteOverrides.map((o) {
      if (o.siteId == event.siteId) {
        return o.copyWith(selfieWarningUploadMinutes: minutes);
      }
      return o;
    }).toList();
    emit(state.copyWith(siteOverrides: newOverrides));
  }

  void _onChangeSiteOverrideResendCooldown(ChangeSiteOverrideResendCooldownEvent event, Emitter<SelfieReminderSettingsState> emit) {
    final minutes = int.tryParse(event.minutes) ?? 0;
    final newOverrides = state.siteOverrides.map((o) {
      if (o.siteId == event.siteId) {
        return o.copyWith(selfieReminderResendCooldownMinutes: minutes);
      }
      return o;
    }).toList();
    emit(state.copyWith(siteOverrides: newOverrides));
  }

  Future<void> _onSaveSettings(SaveSettingsEvent event, Emitter<SelfieReminderSettingsState> emit) async {
    emit(state.copyWith(saveStatus: const ProgressStatus.processing()));
    try {
      final request = SelfieReminderSettingModel(
        selfieReminderEnabled: state.selfieReminderEnabled,
        selfieReminderCount: int.tryParse(state.selfieReminderCount.value) ?? 0,
        selfieActionTimeoutMinutes: int.tryParse(state.selfieActionTimeoutMinutes.value) ?? 0,
        selfieWarningUploadMinutes: int.tryParse(state.selfieWarningUploadMinutes.value) ?? 15,
        selfieReminderResendCooldownMinutes: int.tryParse(state.selfieResendCooldownMinutes.value) ?? 30,
        siteOverrides: state.siteOverrides,
      );

      final result = await processRequest(
        () => _settingRepository.updateSelfieReminderSetting(request: request),
        loadingHandler: _loadingHandler.handleLoading,
      );

      if (result ?? false) {
        emit(state.copyWith(saveStatus: const ProgressStatus.success(true)));
      }
    } catch (e, st) {
      emit(state.copyWith(saveStatus: ProgressStatus.failed(e)));
      handleError(e, st);
    }
  }
}
