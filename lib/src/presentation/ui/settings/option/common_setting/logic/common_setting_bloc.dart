import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:security_saas/src/core/base/base_bloc.dart';
import 'package:security_saas/src/core/base/loading_handler.dart';
import 'package:security_saas/src/core/base/progress_status.dart';
import 'package:security_saas/src/data/repository/setting_repository.dart';
import 'package:security_saas/src/data/services/network/request/leave_setting.dart';
import 'package:security_saas/src/presentation/ui/settings/option/common_setting/logic/common_setting_event.dart';
import 'package:security_saas/src/presentation/ui/settings/option/common_setting/logic/common_setting_state.dart';
import 'package:security_saas/src/utils/form_inputs.dart';

const _minIntervalMinutes = 5;
const _minTaskReminderMinutes = 30;
const _minThresholdMinutes = 30;
const _maxThresholdMinutes = 10080;
const _minIncidentReminderMinutes = 15;
const _minIncidentEscalationMinutes = 60;

base class CommonSettingBloc extends BaseBloc<CommonSettingEvent, CommonSettingState> {
  CommonSettingBloc({required SettingRepository settingRepository, required LoadingHandler loadingHandler})
    : _settingRepository = settingRepository,
      _loadingHandler = loadingHandler,
      super(const CommonSettingState()) {
    on<AttendanceSettingEvent>(onSaveAttendanceSetting);
    on<ApplyToOnChangeEvent>((event, emit) => emit(state.copyWith(applyTo: event.value)));
    on<LateCheckInOnChangeEvent>(
      (event, emit) => emit(
        state.copyWith(lateCheckInTime: ExtraInput.dirty(event.value, minLength: 1, minNumericValue: _minIntervalMinutes)),
      ),
    );
    on<EarlyCheckInAllowanceOnChangeEvent>(
      (event, emit) => emit(
        state.copyWith(
          earlyCheckInAllowance: ExtraInput.dirty(event.value, minLength: 1, minNumericValue: _minIntervalMinutes),
        ),
      ),
    );
    on<EarlyCheckOutOnChangeEvent>(
      (event, emit) => emit(
        state.copyWith(earlyCheckOutTime: ExtraInput.dirty(event.value, minLength: 1, minNumericValue: _minIntervalMinutes)),
      ),
    );
    on<ProfileUpdateThresholdOnChangeEvent>(
      (event, emit) => emit(
        state.copyWith(
          profileUpdateThreshold: ExtraInput.dirty(event.value, minLength: 1, minNumericValue: _minTaskReminderMinutes),
        ),
      ),
    );
    on<AccountDeleteThresholdOnChangeEvent>(
      (event, emit) => emit(
        state.copyWith(
          accountDeleteThreshold: ExtraInput.dirty(
            event.value,
            minLength: 1,
            minNumericValue: _minThresholdMinutes,
            maxNumericValue: _maxThresholdMinutes,
          ),
        ),
      ),
    );
    on<LeaveEscalationThresholdOnChangeEvent>(
      (event, emit) => emit(
        state.copyWith(
          leaveEscalationThreshold: ExtraInput.dirty(
            event.value,
            minLength: 1,
            minNumericValue: _minThresholdMinutes,
            maxNumericValue: _maxThresholdMinutes,
          ),
        ),
      ),
    );
    on<AttendanceApprovalEscalationThresholdOnChangeEvent>(
      (event, emit) => emit(
        state.copyWith(
          attendanceApprovalEscalationThreshold: ExtraInput.dirty(
            event.value,
            minLength: 1,
            minNumericValue: _minThresholdMinutes,
            maxNumericValue: _maxThresholdMinutes,
          ),
        ),
      ),
    );
    on<SupportTicketReminderOnChangeEvent>(
      (event, emit) => emit(
        state.copyWith(
          supportTicketReminder: ExtraInput.dirty(event.value, minLength: 1, minNumericValue: _minIntervalMinutes),
        ),
      ),
    );
    on<SupportTicketEscalationOnChangeEvent>(
      (event, emit) => emit(
        state.copyWith(
          supportTicketEscalation: ExtraInput.dirty(event.value, minLength: 1, minNumericValue: _minIntervalMinutes),
        ),
      ),
    );
    on<ComplaintReminderOnChangeEvent>(
      (event, emit) => emit(
        state.copyWith(
          complaintReminderMinutes: ExtraInput.dirty(event.value, minLength: 1, minNumericValue: _minIntervalMinutes),
        ),
      ),
    );
    on<ComplaintEscalationOnChangeEvent>(
      (event, emit) => emit(
        state.copyWith(
          complaintEscalationMinutes: ExtraInput.dirty(event.value, minLength: 1, minNumericValue: _minIntervalMinutes),
        ),
      ),
    );
    on<PendingLeaveReminderOnChangeEvent>(
      (event, emit) => emit(
        state.copyWith(
          pendingLeaveReminderMinutes: ExtraInput.dirty(event.value, minLength: 1, minNumericValue: _minIntervalMinutes),
        ),
      ),
    );
    on<IncidentReminderOnChangeEvent>(
      (event, emit) => emit(
        state.copyWith(
          incidentReminderMinutes: ExtraInput.dirty(
            event.value,
            minLength: 1,
            minNumericValue: _minIncidentReminderMinutes,
          ),
        ),
      ),
    );
    on<IncidentEscalationOnChangeEvent>(
      (event, emit) => emit(
        state.copyWith(
          incidentAutoUnassignMinutes: ExtraInput.dirty(
            event.value,
            minLength: 1,
            minNumericValue: _minIncidentEscalationMinutes,
          ),
        ),
      ),
    );
    on<GuardOneTimeTaskReminderOnChangeEvent>(
      (event, emit) => emit(
        state.copyWith(
          guardOneTimeTaskReminderMinutes: ExtraInput.dirty(
            event.value,
            minLength: 1,
            minNumericValue: _minTaskReminderMinutes,
          ),
        ),
      ),
    );
    on<GuardDailyTaskReminderOnChangeEvent>(
      (event, emit) => emit(
        state.copyWith(
          guardDailyTaskReminderMinutes: ExtraInput.dirty(
            event.value,
            minLength: 1,
            minNumericValue: _minTaskReminderMinutes,
          ),
        ),
      ),
    );
    on<GuardWeeklyTaskReminderOnChangeEvent>(
      (event, emit) => emit(
        state.copyWith(
          guardWeeklyTaskReminderMinutes: ExtraInput.dirty(
            event.value,
            minLength: 1,
            minNumericValue: _minTaskReminderMinutes,
          ),
        ),
      ),
    );
    on<SiteOneTimeTaskReminderOnChangeEvent>(
      (event, emit) => emit(
        state.copyWith(
          siteOneTimeTaskReminderMinutes: ExtraInput.dirty(
            event.value,
            minLength: 1,
            minNumericValue: _minTaskReminderMinutes,
          ),
        ),
      ),
    );
    on<SiteDailyTaskReminderOnChangeEvent>(
      (event, emit) => emit(
        state.copyWith(
          siteDailyTaskReminderMinutes: ExtraInput.dirty(
            event.value,
            minLength: 1,
            minNumericValue: _minTaskReminderMinutes,
          ),
        ),
      ),
    );
    on<SiteWeeklyTaskReminderOnChangeEvent>(
      (event, emit) => emit(
        state.copyWith(
          siteWeeklyTaskReminderMinutes: ExtraInput.dirty(
            event.value,
            minLength: 1,
            minNumericValue: _minTaskReminderMinutes,
          ),
        ),
      ),
    );
    on<GuardAssetReturnEnabledOnChangeEvent>(
      (event, emit) => emit(state.copyWith(guardAssetReturnEnabled: event.value)),
    );
    on<GuardLeavePolicyVisibleOnChangeEvent>(
      (event, emit) => emit(state.copyWith(guardLeavePolicyVisible: event.value)),
    );
    on<GetAttendanceSettingEvent>(getAttendanceSetting);
  }

  final SettingRepository _settingRepository;
  final LoadingHandler _loadingHandler;

  Future<void> onSaveAttendanceSetting(AttendanceSettingEvent event, Emitter<CommonSettingState> emit) async {
    emit(state.copyWith(status: const ProgressStatus.processing()));
    try {
      final result = await processRequest(
        () => _settingRepository.attendanceSetting(
          request: UpdateAttendanceSettingRequest(
            type: 1,
            days: state.data?.days ?? 0,
            applyTo: event.applyTo ?? state.applyTo,
            lateCheckInTime: int.tryParse(state.lateCheckInTime.value) ?? 0,
            earlyCheckInTime: int.tryParse(state.earlyCheckInAllowance.value) ?? 0,
            earlyCheckOutTime: int.tryParse(state.earlyCheckOutTime.value) ?? 0,
            profileUpdateThreshold: int.tryParse(state.profileUpdateThreshold.value) ?? 0,
            accountDeleteThreshold: int.tryParse(state.accountDeleteThreshold.value) ?? 0,
            leaveEscalationThreshold: int.tryParse(state.leaveEscalationThreshold.value) ?? 0,
            attendanceApprovalEscalationThreshold:
                int.tryParse(state.attendanceApprovalEscalationThreshold.value) ?? 0,
            supportTicketReminderInterval: int.tryParse(state.supportTicketReminder.value) ?? 0,
            supportTicketEscalationInterval: int.tryParse(state.supportTicketEscalation.value) ?? 0,
            complaintReminderMinutes: int.tryParse(state.complaintReminderMinutes.value) ?? 0,
            complaintEscalationMinutes: int.tryParse(state.complaintEscalationMinutes.value) ?? 0,
            leavePendingReminderIntervalMinutes: int.tryParse(state.pendingLeaveReminderMinutes.value) ?? 0,
            incidentReminderMinutes: int.tryParse(state.incidentReminderMinutes.value) ?? 0,
            incidentAutoUnassignMinutes: int.tryParse(state.incidentAutoUnassignMinutes.value) ?? 0,
            guardOneTimeTaskReminderMinutes: int.tryParse(state.guardOneTimeTaskReminderMinutes.value) ?? 0,
            guardDailyTaskReminderMinutes: int.tryParse(state.guardDailyTaskReminderMinutes.value) ?? 0,
            guardWeeklyTaskReminderMinutes: int.tryParse(state.guardWeeklyTaskReminderMinutes.value) ?? 0,
            siteOneTimeTaskReminderMinutes: int.tryParse(state.siteOneTimeTaskReminderMinutes.value) ?? 0,
            siteDailyTaskReminderMinutes: int.tryParse(state.siteDailyTaskReminderMinutes.value) ?? 0,
            siteWeeklyTaskReminderMinutes: int.tryParse(state.siteWeeklyTaskReminderMinutes.value) ?? 0,
            guardAssetReturnEnabled: state.guardAssetReturnEnabled,
            guardLeavePolicyVisible: state.guardLeavePolicyVisible,
          ),
        ),
        loadingHandler: _loadingHandler.handleLoading,
      );
      if (result ?? false) {
        emit(state.copyWith(status: const ProgressStatus.success(true)));
      }
    } catch (error, stackTrace) {
      emit(state.copyWith(status: ProgressStatus.failed(error)));
      handleError(error, stackTrace);
    }
  }

  Future<void> getAttendanceSetting(GetAttendanceSettingEvent event, Emitter<CommonSettingState> emit) async {
    try {
      final result = await processRequest(
        _settingRepository.getAttendanceSetting,
        loadingHandler: _loadingHandler.handleLoading,
      );
      if (result != null) {
        final setting = result;
        emit(
          state.copyWith(
            data: setting,
            applyTo: setting.applyTo ?? 0,
            lateCheckInTime: ExtraInput.dirty(
              '${setting.lateCheckInTime ?? 0}',
              minLength: 1,
              minNumericValue: _minIntervalMinutes,
            ),
            earlyCheckInAllowance: ExtraInput.dirty(
              '${setting.earlyCheckInTime ?? 0}',
              minLength: 1,
              minNumericValue: _minIntervalMinutes,
            ),
            earlyCheckOutTime: ExtraInput.dirty(
              '${setting.earlyCheckOutTime ?? 0}',
              minLength: 1,
              minNumericValue: _minIntervalMinutes,
            ),
            profileUpdateThreshold: ExtraInput.dirty(
              '${setting.profileUpdateThreshold ?? 0}',
              minLength: 1,
              minNumericValue: _minTaskReminderMinutes,
            ),
            accountDeleteThreshold: ExtraInput.dirty(
              '${setting.accountDeleteThreshold ?? 2880}',
              minLength: 1,
              minNumericValue: _minThresholdMinutes,
              maxNumericValue: _maxThresholdMinutes,
            ),
            leaveEscalationThreshold: ExtraInput.dirty(
              '${setting.leaveEscalationThreshold ?? 2880}',
              minLength: 1,
              minNumericValue: _minThresholdMinutes,
              maxNumericValue: _maxThresholdMinutes,
            ),
            attendanceApprovalEscalationThreshold: ExtraInput.dirty(
              '${setting.attendanceApprovalEscalationThreshold ?? 2880}',
              minLength: 1,
              minNumericValue: _minThresholdMinutes,
              maxNumericValue: _maxThresholdMinutes,
            ),
            supportTicketReminder: ExtraInput.dirty(
              '${setting.supportTicketReminderInterval ?? 0}',
              minLength: 1,
              minNumericValue: _minIntervalMinutes,
            ),
            supportTicketEscalation: ExtraInput.dirty(
              '${setting.supportTicketEscalationInterval ?? 0}',
              minLength: 1,
              minNumericValue: _minIntervalMinutes,
            ),
            complaintReminderMinutes: ExtraInput.dirty(
              '${setting.complaintReminderMinutes ?? 0}',
              minLength: 1,
              minNumericValue: _minIntervalMinutes,
            ),
            complaintEscalationMinutes: ExtraInput.dirty(
              '${setting.complaintEscalationMinutes ?? 0}',
              minLength: 1,
              minNumericValue: _minIntervalMinutes,
            ),
            pendingLeaveReminderMinutes: ExtraInput.dirty(
              '${setting.leavePendingReminderIntervalMinutes ?? 0}',
              minLength: 1,
              minNumericValue: _minIntervalMinutes,
            ),
            incidentReminderMinutes: ExtraInput.dirty(
              '${setting.incidentReminderMinutes ?? 0}',
              minLength: 1,
              minNumericValue: _minIncidentReminderMinutes,
            ),
            incidentAutoUnassignMinutes: ExtraInput.dirty(
              '${setting.incidentAutoUnassignMinutes ?? 0}',
              minLength: 1,
              minNumericValue: _minIncidentEscalationMinutes,
            ),
            guardOneTimeTaskReminderMinutes: ExtraInput.dirty(
              '${setting.guardOneTimeTaskReminderMinutes ?? 0}',
              minLength: 1,
              minNumericValue: _minTaskReminderMinutes,
            ),
            guardDailyTaskReminderMinutes: ExtraInput.dirty(
              '${setting.guardDailyTaskReminderMinutes ?? 0}',
              minLength: 1,
              minNumericValue: _minTaskReminderMinutes,
            ),
            guardWeeklyTaskReminderMinutes: ExtraInput.dirty(
              '${setting.guardWeeklyTaskReminderMinutes ?? 0}',
              minLength: 1,
              minNumericValue: _minTaskReminderMinutes,
            ),
            siteOneTimeTaskReminderMinutes: ExtraInput.dirty(
              '${setting.siteOneTimeTaskReminderMinutes ?? 0}',
              minLength: 1,
              minNumericValue: _minTaskReminderMinutes,
            ),
            siteDailyTaskReminderMinutes: ExtraInput.dirty(
              '${setting.siteDailyTaskReminderMinutes ?? 0}',
              minLength: 1,
              minNumericValue: _minTaskReminderMinutes,
            ),
            siteWeeklyTaskReminderMinutes: ExtraInput.dirty(
              '${setting.siteWeeklyTaskReminderMinutes ?? 0}',
              minLength: 1,
              minNumericValue: _minTaskReminderMinutes,
            ),
            guardAssetReturnEnabled: setting.guardAssetReturnEnabled ?? false,
            guardLeavePolicyVisible: setting.guardLeavePolicyVisible ?? false,
          ),
        );
      }
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
    }
  }
}
