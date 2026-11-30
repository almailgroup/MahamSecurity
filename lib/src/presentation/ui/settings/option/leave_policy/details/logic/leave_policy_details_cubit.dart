import 'package:security_saas/src/core/base/base_cubit.dart';
import 'package:security_saas/src/core/base/loading_handler.dart';
import 'package:security_saas/src/core/base/progress_status.dart';
import 'package:security_saas/src/data/model/leave_policy_model.dart';
import 'package:security_saas/src/data/repository/company_repository.dart';
import 'package:security_saas/src/data/services/network/request/leave_policy_request.dart';
import 'leave_policy_details_state.dart';

final class LeavePolicyDetailsCubit extends BaseCubit<LeavePolicyDetailsState> {
  LeavePolicyDetailsCubit({required this.companyRepository, required this.loadingHandler, required this.policyId})
    : super(const LeavePolicyDetailsState());

  final CompanyRepository companyRepository;
  final LoadingHandler loadingHandler;
  final String policyId;

  Future<void> loadLeaveTypes() async {
    emit(state.copyWith(isLoading: true));
    try {
      final result = await companyRepository.getLeaveTypes(policyId);
      final leaveTypes = result.map(LeaveTypeConfig.fromApi).toList();
      emit(state.copyWith(leaveTypes: leaveTypes, isLoading: false));
    } catch (error, stackTrace) {
      emit(state.copyWith(isLoading: false));
      handleError(error, stackTrace);
    }
  }

  Future<void> updateLeaveTypeStatus(String leaveTypeId, bool currentStatus) async {
    emit(state.copyWith(updateStatus: const ProgressStatus.processing()));
    loadingHandler.startLoading();
    try {
      final success = await companyRepository.updateLeaveTypeStatus(leaveTypeId);
      loadingHandler.stopLoading();

      if (success) {
        final updatedTypes = state.leaveTypes.map((type) {
          if (type.id == leaveTypeId) {
            return LeaveTypeConfig(
              id: type.id,
              name: type.name,
              code: type.code,
              isActive: !type.isActive,
              isPaid: type.isPaid,
              eligibleAfterDays: type.eligibleAfterDays,
              totalLeaves: type.totalLeaves,
              carryForwardDays: type.carryForwardDays,
              requiresMedicalDocument: type.requiresMedicalDocument,
              requiresAdvanceNotice: type.requiresAdvanceNotice,
              noticeRules: type.noticeRules,
            );
          }
          return type;
        }).toList();

        emit(state.copyWith(leaveTypes: updatedTypes, updateStatus: const ProgressStatus.success(true)));
      } else {
        emit(state.copyWith(updateStatus: const ProgressStatus.failed('Failed to update status')));
      }
    } catch (error, stackTrace) {
      loadingHandler.stopLoading();
      emit(state.copyWith(updateStatus: ProgressStatus.failed(error.toString())));
      handleError(error, stackTrace);
    }
  }

  bool _areNoticeRulesEqual(List<NoticeRuleConfig> a, List<NoticeRuleConfig> b) {
    if (a.length != b.length) return false;
    for (int i = 0; i < a.length; i++) {
      if (a[i].leaveDays != b[i].leaveDays || a[i].applyBeforeDays != b[i].applyBeforeDays) {
        return false;
      }
    }
    return true;
  }

  Future<void> updateLeaveType(String leaveTypeId, LeaveTypeConfig config) async {
    final originalList = state.leaveTypes.where((element) => element.id == leaveTypeId);
    if (originalList.isEmpty) return;
    final original = originalList.first;

    final detailsChanged = original.name != config.name ||
        original.code != config.code ||
        original.isPaid != config.isPaid ||
        original.eligibleAfterDays != config.eligibleAfterDays ||
        original.totalLeaves != config.totalLeaves ||
        original.carryForwardDays != config.carryForwardDays ||
        original.requiresMedicalDocument != config.requiresMedicalDocument ||
        original.requiresAdvanceNotice != config.requiresAdvanceNotice ||
        !_areNoticeRulesEqual(original.noticeRules, config.noticeRules);

    final statusChanged = original.isActive != config.isActive;

    if (!detailsChanged && !statusChanged) {
      emit(state.copyWith(updateStatus: const ProgressStatus.success(true)));
      return;
    }

    emit(state.copyWith(updateStatus: const ProgressStatus.processing()));
    loadingHandler.startLoading();

    try {
      final futures = <Future<bool>>[];

      if (statusChanged) {
        futures.add(companyRepository.updateLeaveTypeStatus(leaveTypeId));
      }

      if (detailsChanged) {
        final request = LeaveTypeRequest(
          id: leaveTypeId,
          leaveName: config.name,
          leaveCode: config.code,
          leaveType: config.isPaid ? 1 : 0,
          eligibleAfterDays: config.eligibleAfterDays,
          numberOfDaysPerYear: config.totalLeaves,
          carryForwardDays: config.carryForwardDays,
          medicalDocumentRequired: config.requiresMedicalDocument,
          advanceNoticeRequired: config.requiresAdvanceNotice,
          advanceNoticeDays: config.noticeRules
              .map((rule) => AdvanceNoticeDaysRequest(leaveDays: rule.leaveDays, applyBeforeDays: rule.applyBeforeDays))
              .toList(),
        );
        futures.add(companyRepository.updateLeaveType(leaveTypeId, request));
      }

      final results = await Future.wait(futures);
      final allSuccess = results.every((res) => res == true);

      loadingHandler.stopLoading();
      if (allSuccess) {
        await loadLeaveTypes();
        emit(state.copyWith(updateStatus: const ProgressStatus.success(true)));
      } else {
        emit(state.copyWith(updateStatus: const ProgressStatus.failed('Failed to update leave type')));
      }
    } catch (error, stackTrace) {
      loadingHandler.stopLoading();
      emit(state.copyWith(updateStatus: ProgressStatus.failed(error.toString())));
      handleError(error, stackTrace);
    }
  }

  Future<void> addLeaveType(LeaveTypeConfig config) async {
    loadingHandler.startLoading();
    try {
      final request = LeaveTypeRequest(
        leaveName: config.name,
        leaveCode: config.code,
        leaveType: config.isPaid ? 1 : 0,
        eligibleAfterDays: config.eligibleAfterDays,
        numberOfDaysPerYear: config.totalLeaves,
        carryForwardDays: config.carryForwardDays,
        medicalDocumentRequired: config.requiresMedicalDocument,
        advanceNoticeRequired: config.requiresAdvanceNotice,
        advanceNoticeDays: config.noticeRules
            .map((rule) => AdvanceNoticeDaysRequest(leaveDays: rule.leaveDays, applyBeforeDays: rule.applyBeforeDays))
            .toList(),
      );
      final success = await companyRepository.addLeaveType(policyId, request);
      loadingHandler.stopLoading();
      if (success) {
        await loadLeaveTypes();
        emit(state.copyWith(updateStatus: const ProgressStatus.success(true)));
      } else {
        emit(state.copyWith(updateStatus: const ProgressStatus.failed('Failed to add leave type')));
      }
    } catch (error, stackTrace) {
      loadingHandler.stopLoading();
      emit(state.copyWith(updateStatus: ProgressStatus.failed(error.toString())));
      handleError(error, stackTrace);
    }
  }
}
