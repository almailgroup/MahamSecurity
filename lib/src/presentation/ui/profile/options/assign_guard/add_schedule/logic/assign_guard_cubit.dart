import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/foundation.dart';
import 'package:intl/intl.dart';
import 'package:security_saas/src/core/base/base_cubit.dart';
import 'package:security_saas/src/core/base/loading_handler.dart';
import 'package:security_saas/src/core/base/progress_status.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/repository/guard_repository.dart';
import 'package:security_saas/src/data/repository/instruction_repository.dart';
import 'package:security_saas/src/data/repository/shifting_repository.dart';
import 'package:security_saas/src/data/repository/site_supervisor_repository.dart';
import 'package:security_saas/src/data/services/network/response/schedule_response.dart';
import 'package:security_saas/src/data/services/network/response/site_supervisor_response.dart';
import 'package:security_saas/src/localization/generated/l10n.dart';
import 'package:security_saas/src/utils/enum.dart';
import 'package:security_saas/src/utils/form_inputs/extra_field.dart';
import 'package:security_saas/src/utils/guard_selection.dart';

import 'assign_guard_state.dart';

base class AssignGuardCubit extends BaseCubit<AssignGuardState> {
  AssignGuardCubit({
    this.args,
    required GuardRepository guardRepository,
    required CompanyRepository companyRepository,
    required ShiftingRepository shiftingRepository,
    required InstructionRepository instructionRepository,
    required SiteSupervisorRepository siteSupervisorRepository,
    required CommonRepository commonRepository,
    required LoadingHandler loadingHandler,
  }) : _loadingHandler = loadingHandler,
       _guardRepository = guardRepository,
       _companyRepository = companyRepository,
       _shiftingRepository = shiftingRepository,
       _instructionRepository = instructionRepository,
       _siteSupervisorRepository = siteSupervisorRepository,
       _commonRepository = commonRepository,
       super(AssignGuardState(args: args));

  final ScheduleResponseData? args;
  final GuardRepository _guardRepository;
  final CompanyRepository _companyRepository;
  final ShiftingRepository _shiftingRepository;
  final InstructionRepository _instructionRepository;
  final SiteSupervisorRepository _siteSupervisorRepository;
  final CommonRepository _commonRepository;
  final LoadingHandler _loadingHandler;

  void initializeAssigneeType() {
    if (state.assigneeType.value.isNotEmpty) return;
    emit(state.copyWith(assigneeType: ExtraInput.pure(TaskAssigneeType.employee.label)));
  }

  String _supervisorLabel(SiteSupervisorListItem item) {
    final name = item.name?.trim() ?? '';
    final email = item.email?.trim() ?? '';
    if (name.isNotEmpty && email.isNotEmpty) return '$name ($email)';
    if (name.isNotEmpty) return name;
    return email;
  }

  String? _originalAssigneeId() {
    final id = state.args?.assigneeId ?? state.args?.guard?.id;
    if (id == null || id.isEmpty) return null;
    return id;
  }

  void setData({
    required String site,
    required String shift,
    required String guard,
    required String assigneeType,
    required String fromDate,
    required String toDate,
    required List<InstructionResponse> instructionList,
  }) {
    String instructionString = instructionList.map((e) => e.title).toList().join(', ');
    List<String> selectedInstructionList = instructionList.map((e) => e.id).toList();

    final guardLabel = refreshedGuardLabel(
      guards: state.guardList,
      currentLabel: guard,
      originalId: state.args?.guard?.id,
      originalName: state.args?.guard?.name,
    );
    emit(
      state.copyWith(
        site: ExtraInput.pure(site),
        shift: ExtraInput.pure(shift),
        guard: ExtraInput.pure(guardLabel ?? guard),
        assigneeType: ExtraInput.pure(assigneeType),
        instruction: ExtraInput.pure(instructionString),
        instructionList: instructionList,
        fromDate: ExtraInput.pure(fromDate),
        toDate: ExtraInput.pure(toDate),
        selectedInstructionList: selectedInstructionList,
      ),
    );
  }

  String? _selectedAssigneeId() {
    if (state.isSiteSupervisorAssignee) {
      final label = state.guard.value.trim();
      final match = state.siteSupervisorList.where((item) => _supervisorLabel(item) == label).toList();
      if (match.length == 1 && match.first.id.isNotEmpty) return match.first.id;

      final originalId = _originalAssigneeId();
      if (originalId == null) return null;
      final originalName = state.args?.guard?.name?.trim() ?? '';
      if (originalName.isNotEmpty && label == originalName) return originalId;
      final original = state.siteSupervisorList.where((item) => item.id == originalId).toList();
      if (original.length == 1 && _supervisorLabel(original.first) == label) return originalId;
      return null;
    }

    return resolveSelectedGuardId(
      guards: state.guardList,
      selectedLabel: state.guard.value,
      originalId: _originalAssigneeId(),
      originalName: state.args?.guard?.name,
    );
  }

  int get _assigneeUserType =>
      state.isSiteSupervisorAssignee ? UserType.siteSupervisor.value : UserType.guard.value;

  Future<void> getGuardList() async {
    try {
      final result = await _guardRepository.getGuardList(page: 0);
      final guardLabel = state.isSiteSupervisorAssignee
          ? null
          : refreshedGuardLabel(
              guards: result,
              currentLabel: state.guard.value,
              originalId: _originalAssigneeId(),
              originalName: state.args?.guard?.name,
            );
      emit(
        state.copyWith(
          guardList: result,
          guardListLoaded: true,
          guard: guardLabel == null ? state.guard : ExtraInput.pure(guardLabel),
        ),
      );
    } catch (error, stackTrace) {
      emit(state.copyWith(guardListLoaded: true));
      handleError(error, stackTrace);
    }
  }

  Future<void> getSiteSupervisorList() async {
    try {
      final result = await _siteSupervisorRepository.fetchList(
        page: 0,
        isActive: ActiveStatus.active.value,
        isPermission: true,
      );
      String? supervisorLabel;
      if (state.isSiteSupervisorAssignee) {
        final originalId = _originalAssigneeId();
        final match = result.where((item) => item.id == originalId).toList();
        final current = state.guard.value.trim();
        final originalName = state.args?.guard?.name?.trim() ?? '';
        if (match.length == 1 && (current.isEmpty || current == originalName || current == _supervisorLabel(match.first))) {
          supervisorLabel = _supervisorLabel(match.first);
        }
      }
      emit(
        state.copyWith(
          siteSupervisorList: result,
          siteSupervisorListLoaded: true,
          guard: supervisorLabel == null ? state.guard : ExtraInput.pure(supervisorLabel),
        ),
      );
    } catch (error, stackTrace) {
      emit(state.copyWith(siteSupervisorListLoaded: true));
      handleError(error, stackTrace);
    }
  }

  Future<void> getSiteList() async {
    try {
      final result = await processRequest(
        () => _companyRepository.getSiteList(page: 0, limit: 0),
        loadingHandler: _loadingHandler.handleLoading,
      );
      if (result != null) {
        emit(state.copyWith(siteList: result, siteListLoaded: true));
        if (state.args?.moduleType == FormActionType.edit.value && (state.site.value).isNotEmpty) {
          await getShiftList(siteId: state.args?.site?.id ?? '');
          await getInstructionList(siteId: state.args?.site?.id ?? '');
        }
      } else {
        emit(state.copyWith(siteListLoaded: true));
      }
    } catch (error, stackTrace) {
      emit(state.copyWith(siteListLoaded: true));
      handleError(error, stackTrace);
    }
  }

  Future<void> getInstructionList({required String siteId}) async {
    try {
      final result = await processRequest(
        () => _instructionRepository.getInstruction(page: 1, siteId: siteId),
        loadingHandler: _loadingHandler.handleLoading,
      );
      emit(state.copyWith(instructionList: result));
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
    }
  }

  Future<void> getShiftList({required String siteId}) async {
    try {
      final result = await processRequest(
        () => _shiftingRepository.getShiftList(
          page: 0,
          limit: 0,
          siteId: siteId,
          isActive: ActiveStatus.active.value,
        ),
        loadingHandler: _loadingHandler.handleLoading,
      );
      emit(state.copyWith(shiftList: result ?? const [], shiftListLoaded: true));
    } catch (error, stackTrace) {
      emit(state.copyWith(shiftListLoaded: true));
      handleError(error, stackTrace);
    }
  }

  String? _selectedShiftId() {
    final selected = state.shift.value;
    if (selected.isEmpty) return null;
    final byId = state.shiftList.firstWhereOrNull((e) => e.id == selected);
    if (byId != null && byId.id.isNotEmpty) return byId.id;

    final matchesByName = state.shiftList.where((e) => e.shiftName == selected).toList();
    if (matchesByName.length == 1 && matchesByName.first.id.isNotEmpty) {
      return matchesByName.first.id;
    }

    final original = state.args;
    final originalId = original?.shift?.id ?? original?.shiftId;
    if (originalId != null &&
        originalId.isNotEmpty &&
        (original?.shift?.shiftName == selected || originalId == selected)) {
      return originalId;
    }
    return null;
  }

  Future<void> onSiteChanged(String value, String siteId) async {
    emit(
      state.copyWith(
        site: ExtraInput.dirty(value),
        shiftListLoaded: false,
        instruction: const ExtraInput.pure(''),
        selectedInstructionList: const [],
      ),
    );
    await getShiftList(siteId: siteId);
    await getInstructionList(siteId: siteId);
    if (state.shift.value.isNotEmpty) {
      emit(state.copyWith(shift: const ExtraInput.pure(null)));
    }
  }

  Future<void> onAssigneeTypeChanged(String value) async {
    emit(
      state.copyWith(
        assigneeType: ExtraInput.dirty(value),
        guard: const ExtraInput.pure(),
        site: const ExtraInput.pure(),
        shift: const ExtraInput.pure(),
        instruction: const ExtraInput.pure(''),
        selectedInstructionList: const [],
        shiftList: const [],
        shiftListLoaded: false,
      ),
    );
  }

  Future<void> onGuardChanged(String value) async {
    emit(
      state.copyWith(
        guard: ExtraInput.dirty(value),
        shift: const ExtraInput.pure(),
        instruction: const ExtraInput.pure(''),
        selectedInstructionList: const [],
      ),
    );
    await _applyAssigneeSite(value);
  }

  Future<void> _applyAssigneeSite(String label) async {
    final siteId = _siteIdForAssignee(label);
    if (siteId == null || siteId.isEmpty) {
      emit(state.copyWith(site: const ExtraInput.pure(), shiftList: const [], shiftListLoaded: false));
      return;
    }
    final site = state.siteList.firstWhereOrNull(
      (item) => item.id == siteId && item.isActive == ActiveStatus.active.value,
    );
    if (site == null) {
      emit(state.copyWith(site: const ExtraInput.pure(), shiftList: const [], shiftListLoaded: false));
      return;
    }
    await onSiteChanged(site.nameWithEmail, site.id);
  }

  String? _siteIdForAssignee(String label) {
    if (state.isSiteSupervisorAssignee) {
      final match = state.siteSupervisorList.where((item) => _supervisorLabel(item) == label).toList();
      if (match.length == 1 && match.first.sites.isNotEmpty) return match.first.sites.first.id;
      return null;
    }
    return findGuardBySelection(state.guardList, label)?.effectiveSiteId;
  }

  void onShiftChanged(String value) {
    emit(state.copyWith(shift: ExtraInput.dirty(value)));
  }

  void onFromDateChanged(String value) {
    final currentToDate = state.toDate.value;

    // If To Date exists and is before new From Date, clear it
    if (currentToDate.isNotEmpty) {
      try {
        final from = DateFormat('yyyy-MM-dd').parse(value);
        final to = DateFormat('yyyy-MM-dd').parse(currentToDate);
        if (from.isAfter(to)) {
          emit(state.copyWith(fromDate: ExtraInput.dirty(value), toDate: const ExtraInput.dirty('')));
          return;
        }
      } catch (_) {}
    }
    emit(state.copyWith(fromDate: ExtraInput.dirty(value)));
  }

  void onToDateChanged(String value) {
    emit(state.copyWith(toDate: ExtraInput.dirty(value)));
  }

  void onInstructionChanged(String value) {
    emit(state.copyWith(instruction: ExtraInput.dirty(value)));
  }

  void onInstructionListChanged(List<String> value, List<InstructionResponse> instructionList) {
    final selectedInstructionList = value
        .map(
          (title) => instructionList
              .firstWhere(
                (instruction) => instruction.title == title,
                orElse: () => const InstructionResponse(id: '', title: ''),
              )
              .id,
        )
        .where((id) => id.isNotEmpty)
        .toList();
    emit(
      state.copyWith(selectedInstructionList: selectedInstructionList, instruction: ExtraInput.dirty(value.join(','))),
    );
  }

  bool isScheduleEdited() {
    final timezone = _commonRepository.getCompanyTimeZone();

    final original = state.args;

    final siteChanged = original?.site?.name != state.site.value;

    final shiftChanged = (original?.shift?.id ?? original?.shiftId) != state.shift.value;

    final originalType = original?.assigneeUserType == UserType.siteSupervisor.value
        ? TaskAssigneeType.site.label
        : TaskAssigneeType.employee.label;
    final assigneeTypeChanged = originalType != state.assigneeType.value;

    final guardChanged = (original?.assigneeId ?? original?.guard?.id) != _selectedAssigneeId();

    final fromDateChanged = original?.fromDate?.convertUtcToZone(timezone, 'yyyy-MM-dd') != state.fromDate.value;

    final toDateChanged = original?.toDate?.convertUtcToZone(timezone, 'yyyy-MM-dd') != state.toDate.value;

    final originalInstructionsIdList = original?.instructions?.map((e) => e.id).toList() ?? [];
    final currentInstructionsIdList = state.selectedInstructionList;

    final instructionsChanged = !listEquals(originalInstructionsIdList, currentInstructionsIdList);

    return siteChanged ||
        shiftChanged ||
        guardChanged ||
        assigneeTypeChanged ||
        fromDateChanged ||
        toDateChanged ||
        instructionsChanged;
  }

  Future<void> addSchedule() async {
    final siteId = state.siteList.firstWhere((e) => e.nameWithEmail == state.site.value || e.name == state.site.value).id;

    final assigneeId = _selectedAssigneeId();
    if (assigneeId == null || assigneeId.isEmpty) {
      final error = state.isSiteSupervisorAssignee
          ? AppLocalizations.current.pleaseSelectSiteSupervisor
          : AppLocalizations.current.selectEmployee;
      emit(state.copyWith(status: ProgressStatus.failed(error)));
      handleError(error, StackTrace.current);
      return;
    }

    final shiftId = _selectedShiftId();
    if (shiftId == null || shiftId.isEmpty) {
      final error = AppLocalizations.current.selectShift;
      emit(state.copyWith(status: ProgressStatus.failed(error)));
      handleError(error, StackTrace.current);
      return;
    }
    emit(state.copyWith(status: const ProgressStatus.processing()));
    try {
      final result = await processRequest(
        () => _companyRepository.addSchedule(
          siteId: siteId,
          shiftId: shiftId,
          assigneeId: assigneeId,
          assigneeUserType: _assigneeUserType,
          fromDate: state.fromDate.value,
          toDate: state.toDate.value,
          instructions: state.selectedInstructionList,
        ),
        loadingHandler: _loadingHandler.handleLoading,
      );
      if (result != null) {
        emit(state.copyWith(status: const ProgressStatus.success(true)));
      }
    } catch (error, stackTrace) {
      emit(state.copyWith(status: ProgressStatus.failed(error)));
      handleError(error, stackTrace);
    }
  }

  Future<void> updateSchedule() async {
    if (state.isNotValid) return;
    emit(state.copyWith(status: const ProgressStatus.processing()));

    if (!isScheduleEdited()) {
      emit(state.copyWith(status: const ProgressStatus.success(true)));
    } else {
      final siteId = state.siteList.firstWhere((e) => e.nameWithEmail == state.site.value || e.name == state.site.value).id;

      final assigneeId = _selectedAssigneeId();
      if (assigneeId == null || assigneeId.isEmpty) {
        final error = state.isSiteSupervisorAssignee
            ? AppLocalizations.current.pleaseSelectSiteSupervisor
            : AppLocalizations.current.selectEmployee;
        emit(state.copyWith(status: ProgressStatus.failed(error)));
        handleError(error, StackTrace.current);
        return;
      }

      final shiftId = _selectedShiftId();
      if (shiftId == null || shiftId.isEmpty) {
        final error = AppLocalizations.current.selectShift;
        emit(state.copyWith(status: ProgressStatus.failed(error)));
        handleError(error, StackTrace.current);
        return;
      }
      try {
        final result = await processRequest(
          () => _companyRepository.updateSchedule(
            schedulingId: state.args?.id ?? '',
            siteId: siteId,
            shiftId: shiftId,
            assigneeId: assigneeId,
            assigneeUserType: _assigneeUserType,
            fromDate: state.fromDate.value,
            toDate: state.toDate.value,
            instructions: state.selectedInstructionList,
          ),
          loadingHandler: _loadingHandler.handleLoading,
        );
        if (result != null) {
          emit(state.copyWith(status: const ProgressStatus.success(true)));
        }
      } catch (error, stackTrace) {
        emit(state.copyWith(status: ProgressStatus.failed(error)));
        handleError(error, stackTrace);
      }
    }
  }
}
