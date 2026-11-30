import 'package:intl/intl.dart';
import 'package:security_saas/src/core/base/base_cubit.dart';
import 'package:security_saas/src/core/base/loading_handler.dart';
import 'package:security_saas/src/core/base/progress_status.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/services/network/request/leave_policy_request.dart';
import 'package:security_saas/src/presentation/ui/settings/option/leave_policy/add_leave_policy/logic/add_leave_policy_state.dart';

base class AddLeavePolicyCubit extends BaseCubit<AddLeavePolicyState> {
  AddLeavePolicyCubit({
    this.initialPolicy,
    required CompanyRepository companyRepository,
    required LoadingHandler loadingHandler,
  }) : _companyRepository = companyRepository,
       _loadingHandler = loadingHandler,
       super(
         AddLeavePolicyState(
           policyName: initialPolicy?.policyName ?? '',
           leaveYearType: initialPolicy?.leaveYearType,
           startDate: initialPolicy?.startDate,
           endDate: initialPolicy?.endDate,
           leaveTypes: const [],
           existingPolicy: initialPolicy,
           isLoading: initialPolicy != null,
         ),
       ) {
    if (initialPolicy != null) {
      _loadLeaveTypes();
    }
  }

  final CustomLeavePolicy? initialPolicy;

  final CompanyRepository _companyRepository;
  final LoadingHandler _loadingHandler;

  Future<void> _loadLeaveTypes() async {
    try {
      final result = await _companyRepository.getLeaveTypes(initialPolicy!.id);
      final leaveTypes = result.map(LeaveTypeConfig.fromApi).toList();
      emit(state.copyWith(leaveTypes: leaveTypes, isLoading: false));
    } catch (error, stackTrace) {
      emit(state.copyWith(isLoading: false));
      handleError(error, stackTrace);
    }
  }

  void updatePolicyName(String name) {
    if (state.isViewOnly) return;
    emit(state.copyWith(policyName: name));
  }

  void updateApplicableFor(int? applicableFor) {
    if (state.isViewOnly) return;
    emit(state.copyWith(applicableFor: applicableFor));
  }

  void updateLeaveYearType(String? yearType) {
    if (state.isViewOnly) return;
    if (yearType != 'Financial year') {
      emit(state.clearDates(leaveYearType: yearType));
    } else {
      emit(state.copyWith(leaveYearType: yearType));
    }
  }

  void updateStartDate(String? dateString) {
    if (state.isViewOnly) return;
    if (dateString == null || dateString.isEmpty) {
      emit(state.clearDates());
      return;
    }

    try {
      final format = DateFormat('dd/MM/yyyy');
      final start = format.parse(dateString);
      // Auto-calculate end date to be 1 year after start date minus 1 day.
      final end = DateTime(start.year + 1, start.month, start.day).subtract(const Duration(days: 1));
      final endDateString = format.format(end);

      emit(state.copyWith(startDate: dateString, endDate: endDateString));
    } catch (_) {
      emit(state.clearDates().copyWith(startDate: dateString));
    }
  }

  void addLeaveType(LeaveTypeConfig leaveType) {
    if (state.isViewOnly) return;
    final updatedList = List<LeaveTypeConfig>.from(state.leaveTypes)..add(leaveType);
    emit(state.copyWith(leaveTypes: updatedList));
  }

  void deleteLeaveType(String id) {
    if (state.isViewOnly) return;
    final updatedList = state.leaveTypes.where((item) => item.id != id).toList();
    emit(state.copyWith(leaveTypes: updatedList));
  }

  Future<void> savePolicy() async {
    if (!state.isValid || state.isViewOnly) return;

    emit(state.copyWith(status: const ProgressStatus.processing()));

    try {
      // Map display label → backend int enum (CompanyLeaveYearType)
      const yearTypeMap = {
        'Calendar year': 1,  // CALENDAR
        'Financial year': 2, // FINANCIAL
        'Anniversary': 3,    // ANNIVERSARY
      };
      final leaveYearTypeInt = yearTypeMap[state.leaveYearType];
      final applicableFor = state.applicableFor;

      if (leaveYearTypeInt == null || applicableFor == null) {
        emit(state.copyWith(status: const ProgressStatus.failed('Invalid leave year type')));
        return;
      }

      // Check for duplicate year type only when adding or changing the year type
      final isYearTypeChanged = state.existingPolicy?.leaveYearType != state.leaveYearType;
      if (isYearTypeChanged) {
        final canCreate = await _companyRepository.checkLeaveYearType(
          leaveYearTypeInt,
          applicableFor: applicableFor,
        );
        if (!canCreate) {
          final errorMessage = switch (leaveYearTypeInt) {
            1 => 'calendarPolicyAlreadyExists',
            2 => 'financialPolicyAlreadyExists',
            3 => 'anniversaryPolicyAlreadyExists',
            _ => 'policyAlreadyExists',
          };
          emit(state.copyWith(status: ProgressStatus.failed(errorMessage)));
          return;
        }
      }

      String? isoStartDate;
      if (leaveYearTypeInt == 2 && state.startDate != null) {
        // Financial year requires a start date
        final parsedDate = DateFormat('dd/MM/yyyy').parse(state.startDate!);
        isoStartDate = parsedDate.toIso8601String();
      }

      final leaveTypeRequests = state.leaveTypes.map((type) {
        final isMatchObjectId = RegExp(r'^[a-fA-F0-9]{24}$').hasMatch(type.id);
        return LeaveTypeRequest(
          id: isMatchObjectId ? type.id : null,
          leaveName: type.name,
          leaveCode: type.code,
          leaveType: type.isPaid ? 1 : 0,
          eligibleAfterDays: type.eligibleAfterDays,
          numberOfDaysPerYear: type.totalLeaves,
          carryForwardDays: type.carryForwardDays,
          medicalDocumentRequired: type.requiresMedicalDocument,
          advanceNoticeRequired: type.requiresAdvanceNotice,
          advanceNoticeDays: type.noticeRules
              .map((rule) => AdvanceNoticeDaysRequest(leaveDays: rule.leaveDays, applyBeforeDays: rule.applyBeforeDays))
              .toList(),
        );
      }).toList();

      final request = AddLeavePolicyRequest(
        policyId: state.existingPolicy?.id,
        policyName: state.policyName,
        leaveYearType: leaveYearTypeInt,
        applicableFor: applicableFor,
        financialYearStart: isoStartDate,
        leaveTypes: leaveTypeRequests,
      );

      final result = await processRequest(
        () => _companyRepository.addLeavePolicy(request),
        loadingHandler: _loadingHandler.handleLoading,
      );

      if (result == true) {
        emit(state.copyWith(status: const ProgressStatus.success(true)));
      } else {
        emit(state.copyWith(status: const ProgressStatus.failed('Failed to save leave policy')));
      }
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
      emit(state.copyWith(status: ProgressStatus.failed(error)));
    }
  }
}
