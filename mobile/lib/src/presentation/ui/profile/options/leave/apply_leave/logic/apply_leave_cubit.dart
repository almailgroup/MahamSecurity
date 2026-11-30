import 'dart:async';

import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/cupertino.dart';
import 'package:image_picker/image_picker.dart';
import 'package:intl/intl.dart';
import 'package:path/path.dart' as path;
import 'package:security_saas/src/core/base/loading_handler.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/repository/guard_repository.dart';
import 'package:security_saas/src/data/repository/leave_repository.dart';
import 'package:security_saas/src/data/repository/site_supervisor_repository.dart';
import 'package:security_saas/src/data/services/network/request/leave_request.dart';
import 'package:security_saas/src/data/services/network/response/leave_response.dart';
import 'package:security_saas/src/data/services/network/response/site_supervisor_response.dart';
import 'package:security_saas/src/localization/generated/l10n.dart';
import 'package:security_saas/src/presentation/ui/profile/options/leave/apply_leave/widgets/widgets.dart';
import 'package:security_saas/src/utils/aws_upload_file_helper.dart';
import 'package:security_saas/src/utils/enum.dart';
import 'package:security_saas/src/utils/form_inputs/extra_field.dart';
import 'package:security_saas/src/utils/guard_selection.dart';

import 'apply_leave_state.dart';

base class LeaveCubit extends BaseCubit<LeaveState> {
  LeaveCubit({
    this.args,
    required LoadingHandler loadingHandler,
    required LeaveRepository leaveRepository,
    required AmazonRepository amazonRepository,
    required GuardRepository guardRepository,
    required SiteSupervisorRepository siteSupervisorRepository,
    required CompanyRepository companyRepository,
    required CommonRepository commonRepository,
  }) : _amazonRepository = amazonRepository,
       _leaveRepository = leaveRepository,
       _loadingHandler = loadingHandler,
       _guardRepository = guardRepository,
       _siteSupervisorRepository = siteSupervisorRepository,
       _companyRepository = companyRepository,
       _commonRepository = commonRepository,
       super(
         LeaveState(
           args: args,
           assigneeUserType: _initialAssigneeUserType(args),
           fromCustomHalfDay: LeaveOptions.firstHalf.title,
           toCustomHalfDay: LeaveOptions.secondHalf.title,
         ),
       );
  final LeaveResponseData? args;
  final AmazonRepository _amazonRepository;
  final LeaveRepository _leaveRepository;
  final LoadingHandler _loadingHandler;
  final GuardRepository _guardRepository;
  final SiteSupervisorRepository _siteSupervisorRepository;
  final CompanyRepository _companyRepository;
  final CommonRepository _commonRepository;

  static int _initialAssigneeUserType(LeaveResponseData? args) {
    final subjectType = args?.userId?.userType;
    if (subjectType == UserType.siteSupervisor.value || subjectType == UserType.guard.value) {
      return subjectType!;
    }
    final requested = args?.assigneeUserType;
    if (requested == UserType.siteSupervisor.value || requested == UserType.guard.value) {
      return requested!;
    }
    return UserType.guard.value;
  }

  bool get _isSupervisorSubject => state.assigneeUserType == UserType.siteSupervisor.value;

  /// Only a site supervisor applying leave for a guard. Company, a guard, and a
  /// site supervisor applying their own leave do not use the site-schedule check.
  bool get showsGuardSiteScheduleWarning {
    final user = DependencyHelper.instance<LocalStorageService>().userData;
    if (user?.userType != UserType.siteSupervisor.value) return false;
    if (state.args?.personalLeave == true || _isSupervisorSubject) return false;
    final subjectId = state.args?.userId?.id;
    final selfId = user?.id;
    if (subjectId != null && subjectId.isNotEmpty && subjectId == selfId) return false;
    return true;
  }

  /// Company holidays are shown beside week offs. A missing permission should not block apply leave.
  Future<void> loadHolidays() async {
    try {
      final holidays = await _companyRepository.getHolidayList(page: 1, limit: 500, isPermission: true);
      if (isClosed) return;
      emit(state.copyWith(holidays: holidays));
    } catch (_) {}
  }

  void setData({
    required BuildContext context,
    required String guard,
    required String note,
    required String leaveStartDate,
    required String leaveEndDate,
    required double leaveDaysCount,
    required LeaveRequestType leaveType,
    required List<dynamic> selectImageList,
    required List<LeaveDate> leaveDate,
    required List<DocumentResponseModel> leaveDocuments,
    required TextEditingController leaveTypeController,
  }) {
    final timezone = _commonRepository.getCompanyTimeZone();
    final dailyDurations = <DateTime, String>{};

    for (final leave in leaveDate) {
      final parsedDate = DateTime.tryParse(leave.date.toString())?.toCompanyTimeZone(timezone);
      if (parsedDate != null) {
        final normalizedKey = DateTime(parsedDate.year, parsedDate.month, parsedDate.day);
        final durationType = leave.durationType;
        final option = LeaveOptions.values.firstWhere((e) => e.value == durationType, orElse: () => LeaveOptions.fullDay);
        dailyDurations[normalizedKey] = option.getLocalizedValue();
      }
    }

    final hasHalfDay = (leaveDate).any((e) => e.durationType != 3);

    final startDate = (DateTime.tryParse(args?.leaveDate?[0].date ?? '') ?? DateTime.now()).toCompanyTimeZone(timezone);
    final lastLeaveIdx = (args?.leaveDate?.length ?? 1) - 1;
    final endDate =
        (DateTime.tryParse(args?.leaveDate?[lastLeaveIdx < 0 ? 0 : lastLeaveIdx].date ?? '') ?? DateTime.now())
            .toCompanyTimeZone(timezone);
    final days = calculateDaysBetween(startDate.toString(), endDate.toString(), weekOffDays: weekOffDays);

    setStartDate(startDate, leaveTypeController: leaveTypeController, context: context);
    setEndDate(endDate, days.toDouble(), leaveTypeController: leaveTypeController, context: context);

    emit(
      state.copyWith(
        guard: ExtraInput.pure(
          refreshedGuardLabel(
                guards: state.guardList,
                currentLabel: guard,
                originalId: state.args?.userId?.id,
                originalName: state.args?.userId?.name,
              ) ??
              guard,
        ),
        selectImageList: selectImageList,
        leaveDocuments: leaveDocuments,
        note: ExtraInput.pure(note),
        leaveDaysCount: leaveDaysCount,
        leaveType: ExtraInput.pure(_editedLeaveTypeLabel(leaveType)),
        startDate: ExtraInput.pure(leaveStartDate),
        endDate: ExtraInput.pure(leaveEndDate),
        selectedIndex: hasHalfDay ? 1 : 0,
        dailyDurations: dailyDurations,
      ),
    );
  }

  List<int> get weekOffDays {
    if (state.guard.value.isNotEmpty && state.guard.value != 'Guard ID') {
      if (state.selectedWeekOffDays.isNotEmpty) return state.selectedWeekOffDays;
      if (state.guardList.isNotEmpty) {
        final selected = findGuardBySelection(state.guardList, state.guard.value);
        return selected?.guard?.weekOffDays ?? const [];
      }
      return const [];
    }
    if (state.selectedWeekOffDays.isNotEmpty) return state.selectedWeekOffDays;
    return DependencyHelper.instance<LocalStorageService>().userData?.guardDetails?.weekOffDays ?? const [];
  }

  Future<void> _loadSubjectSchedules(String guardId) async {
    if (guardId.isEmpty || !showsGuardSiteScheduleWarning) {
      emit(state.copyWith(subjectSchedules: const [], subjectSchedulesLoaded: false));
      return;
    }
    emit(state.copyWith(subjectSchedules: const [], subjectSchedulesLoaded: false));
    try {
      // Assigned-schedules for a site supervisor, filtered to guards, returns
      // only that guard's active schedules on the supervisor's sites.
      final schedules = await _companyRepository.getScheduleList(
        page: 1,
        limit: 500,
        guardId: guardId,
        assigneeUserType: UserType.guard.value,
        isCancel: CancelStatus.active.value,
        assignedSchedules: true,
      );
      if (isClosed || !showsGuardSiteScheduleWarning) return;
      emit(state.copyWith(subjectSchedules: schedules, subjectSchedulesLoaded: true));
    } catch (_) {
      if (isClosed) return;
      emit(state.copyWith(subjectSchedules: const [], subjectSchedulesLoaded: true));
    }
  }

  Future<void> getAvailableLeaves({String? guardId, String? policyId}) async {
    _rememberSelfJoinDate(guardId);
    emit(state.copyWith(isLoading: true, leaveTypesList: const []));
    try {
      final result = await processRequest(
        () => _leaveRepository.getAvailableLeaves(guardId: guardId, isPermission: true),
      );
      if (result != null) {
        final weekOffDays = result.weekOffDays ?? const <int>[];
        emit(
          state.copyWith(
            leaveTypeData: result,
            leaveTypesList: (result.hasAssignment == true && result.leaveTypes != null && result.leaveTypes!.isNotEmpty)
                ? result.leaveTypes
                : [],
            selectedWeekOffDays: weekOffDays.isNotEmpty ? weekOffDays : state.selectedWeekOffDays,
          ),
        );
      }

      final storage = DependencyHelper.instance<LocalStorageService>();
      var effectiveGuardId = guardId ?? storage.guardId;
      if ((effectiveGuardId == null || effectiveGuardId.isEmpty) &&
          storage.userData?.userType == UserType.siteSupervisor.value) {
        effectiveGuardId = storage.userData?.id;
      }
      var resolvedPolicyId = policyId ?? result?.policyId;
      if ((resolvedPolicyId == null || resolvedPolicyId.isEmpty) &&
          effectiveGuardId != null &&
          effectiveGuardId.isNotEmpty) {
        if (state.guardList.isNotEmpty) {
          resolvedPolicyId = state.guardList.firstWhereOrNull((e) => e.id == effectiveGuardId)?.leavePolicyId;
        }
        resolvedPolicyId ??= DependencyHelper.instance<LocalStorageService>().userData?.guardDetails?.leavePolicyId;
      }

      if (resolvedPolicyId != null && resolvedPolicyId.isNotEmpty) {
        final selectedGuardId =
            showsGuardSiteScheduleWarning && guardId != null && guardId.isNotEmpty ? guardId : null;
        final leaveTypes = await processRequest(
          () => _leaveRepository.getLeaveTypes(
            policyId: resolvedPolicyId!,
            assigneeId: selectedGuardId,
            isPermission: true,
          ),
        );
        if (leaveTypes != null) {
          emit(state.copyWith(leaveTypesList: leaveTypes));
        }
      }
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
    } finally {
      emit(state.copyWith(isLoading: false));
    }
    if (showsGuardSiteScheduleWarning && guardId != null && guardId.isNotEmpty) {
      await _loadSubjectSchedules(guardId);
    }
  }

  Future<void> getGuardList() async {
    try {
      final result = await processRequest(
        () => _guardRepository.getGuardList(page: 0),
        loadingHandler: _loadingHandler.handleLoading,
      );
      final guards = result ?? const <GuardResponseData>[];
      if (_isSupervisorSubject) {
        emit(state.copyWith(guardList: guards));
        return;
      }
      final guardLabel = refreshedGuardLabel(
        guards: guards,
        currentLabel: state.guard.value,
        originalId: state.args?.userId?.id,
        originalName: state.args?.userId?.name,
      );
      emit(
        state.copyWith(
          guardList: guards,
          guard: guardLabel == null ? state.guard : ExtraInput.pure(guardLabel),
        ),
      );
      if (state.guard.value.isNotEmpty && state.guard.value != 'Guard ID') {
        final guardId = resolveSelectedGuardId(
          guards: guards,
          selectedLabel: state.guard.value,
          originalId: state.args?.userId?.id,
          originalName: state.args?.userId?.name,
        );
        if (guardId != null) {
          await _loadSelectedGuardWeekOffDays(guardId);
          _refreshLeaveDaysAfterWeekOffChange();
        }
      }
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
    }
  }

  Future<void> getSiteSupervisorList() async {
    try {
      final result = await processRequest(
        () => _siteSupervisorRepository.fetchList(
          page: 0,
          limit: 0,
          isActive: ActiveStatus.active.value,
          isPermission: true,
        ),
      );
      final supervisors = result ?? const <SiteSupervisorListItem>[];
      var guard = state.guard;
      if (_isSupervisorSubject) {
        final originalId = state.args?.userId?.id;
        final match = supervisors.where((item) => item.id == originalId).toList();
        if (match.length == 1) {
          guard = ExtraInput.pure(_supervisorLabel(match.first, supervisors));
        }
      }
      emit(state.copyWith(siteSupervisorList: supervisors, guard: guard));
      if (_isSupervisorSubject && _isEditingExistingLeave) {
        final supervisorId = _selectedSupervisorId() ?? state.args?.userId?.id;
        if (supervisorId != null && supervisorId.isNotEmpty) {
          await loadSupervisorLeaveContext(supervisorId);
        }
      }
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
    }
  }

  void onAssigneeTypeChanged(int userType) {
    if (userType != UserType.guard.value && userType != UserType.siteSupervisor.value) return;
    if (state.assigneeUserType == userType) return;
    emit(
      state.copyWith(
        assigneeUserType: userType,
        guard: const ExtraInput.pure(),
        leaveType: const ExtraInput.pure(),
        leaveTypesList: const [],
        clearLeaveTypeData: true,
        selectedWeekOffDays: const [],
        startDate: const ExtraInput.dirty(''),
        endDate: const ExtraInput.dirty(''),
        dailyDurations: const {},
        leaveDaysCount: 0,
        clearSelectedJoinDate: true,
        subjectSchedules: const [],
        subjectSchedulesLoaded: false,
      ),
    );
  }

  void onSupervisorChanged(String value) {
    final selected = _findSupervisor(value);
    final supervisorId = selected?.id ?? '';
    if (supervisorId.isEmpty) {
      handleError(AppLocalizations.current.selectSiteSupervisor, StackTrace.current);
      return;
    }
    emit(
      state.copyWith(
        guard: ExtraInput.dirty(_supervisorLabel(selected!, state.siteSupervisorList)),
        leaveType: const ExtraInput.dirty(''),
        leaveTypesList: const [],
        isLoading: true,
      ),
    );
    unawaited(loadSupervisorLeaveContext(supervisorId));
  }

  Future<void> loadSupervisorLeaveContext(String supervisorId) async {
    if (supervisorId.isEmpty) return;
    try {
      final details = await processRequest(
        () => _siteSupervisorRepository.fetchDetails(supervisorId, isPermission: true),
        loadingHandler: _loadingHandler.handleLoading,
      );
      _setSubjectJoinDate(calendarJoinDay(details?.joinDate));
      emit(
        state.copyWith(
          selectedWeekOffDays: details?.weekOffDays ?? const <int>[],
          subjectSchedules: const [],
          subjectSchedulesLoaded: false,
        ),
      );
      await getAvailableLeaves(guardId: supervisorId, policyId: details?.leavePolicyId);
      _refreshLeaveDaysAfterWeekOffChange();
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
    }
  }

  void setGuardControllerData() {
    emit(state.copyWith(guard: const ExtraInput.pure('Guard ID')));
  }

  void onLeaveTypeChanged(String value) {
    emit(state.copyWith(leaveType: ExtraInput.dirty(value)));
  }

  void initDailyDurations(DateTime start, DateTime end, BuildContext context) {
    final days = getWorkingDateRange(start, end, weekOffDays: weekOffDays);
    final defaultMap = {for (final day in days) DateTime(day.year, day.month, day.day): LeaveOptions.fullDay.getLocalizedValue()};
    emit(state.copyWith(dailyDurations: defaultMap));
  }

  List<DateTime> getDateRange(DateTime start, DateTime end) {
    return getWorkingDateRange(start, end, weekOffDays: weekOffDays);
  }

  void updateDailyDuration(DateTime date, String value, {required TextEditingController leaveTypeController}) {
    final normalizedKey = DateTime(date.year, date.month, date.day);
    final updated = Map<DateTime, String>.from(state.dailyDurations)..[normalizedKey] = value;
    emit(state.copyWith(dailyDurations: updated));
    recalculateLeaveDaysCount(leaveTypeController: leaveTypeController);
  }

  void onNoteChanged(String value) {
    emit(state.copyWith(note: ExtraInput.dirty(value, maxLength: 300, atleastOneLetter: true)));
  }

  void onGuardChanged(String value) {
    final selected = findGuardBySelection(state.guardList, value);
    final guardId = selected?.id;
    if (guardId == null || guardId.isEmpty) {
      handleError(AppLocalizations.current.selectEmployee, StackTrace.current);
      return;
    }
    final joinDate = calendarJoinDay(selected!.guard?.joinDate);
    emit(
      state.copyWith(
        guard: ExtraInput.dirty(guardSelectionLabel(selected, state.guardList)),
        leaveType: const ExtraInput.dirty(''),
        leaveTypesList: const [],
        isLoading: true,
        selectedJoinDate: joinDate,
        clearSelectedJoinDate: joinDate == null,
      ),
    );
    _dropDatesBeforeJoin(joinDate);

    getAvailableLeaves(guardId: guardId);
    unawaited(_onSelectedGuardWeekOffDaysChanged(guardId));
  }

  String? _selectedGuardId() {
    return resolveSelectedGuardId(
      guards: state.guardList,
      selectedLabel: state.guard.value,
      originalId: state.args?.userId?.id,
      originalName: state.args?.userId?.name,
    );
  }

  String? _selectedSubjectId() {
    if (_isEditingExistingLeave) {
      final originalId = state.args?.userId?.id?.trim();
      if (originalId != null && originalId.isNotEmpty) return originalId;
    }
    if (_isSupervisorSubject) return _selectedSupervisorId();
    return _selectedGuardId();
  }

  String? _selectedSupervisorId() {
    final selected = state.guard.value.trim();
    final list = state.siteSupervisorList;
    if (selected.isNotEmpty) {
      final byLabel = list.where((item) => _supervisorLabel(item, list) == selected).toList();
      if (byLabel.length == 1 && byLabel.first.id.isNotEmpty) return byLabel.first.id;
      final byName = list.where((item) => (item.name?.trim() ?? '') == selected).toList();
      if (byName.length == 1 && byName.first.id.isNotEmpty) return byName.first.id;
    }
    return null;
  }

  SiteSupervisorListItem? _findSupervisor(String value) {
    final selected = value.trim();
    if (selected.isEmpty) return null;
    final list = state.siteSupervisorList;
    final byLabel = list.where((item) => _supervisorLabel(item, list) == selected).toList();
    if (byLabel.length == 1) return byLabel.first;
    final byName = list.where((item) => (item.name?.trim() ?? '') == selected).toList();
    if (byName.length == 1) return byName.first;
    return null;
  }

  String supervisorPickerLabel(SiteSupervisorListItem item) {
    return _supervisorLabel(item, state.siteSupervisorList);
  }

  String _supervisorLabel(SiteSupervisorListItem item, List<SiteSupervisorListItem> list) {
    final name = item.name?.trim() ?? '';
    final email = item.email?.trim() ?? '';
    final base = name.isNotEmpty && email.isNotEmpty
        ? '$name ($email)'
        : (name.isNotEmpty ? name : email);
    final sameLabel = list.where((entry) {
      final entryName = entry.name?.trim() ?? '';
      final entryEmail = entry.email?.trim() ?? '';
      final entryBase = entryName.isNotEmpty && entryEmail.isNotEmpty
          ? '$entryName ($entryEmail)'
          : (entryName.isNotEmpty ? entryName : entryEmail);
      return entryBase == base;
    }).length;
    if (sameLabel <= 1 || item.id.isEmpty) return base;
    final suffix = item.id.length > 6 ? item.id.substring(item.id.length - 6) : item.id;
    return '$base · $suffix';
  }

  Future<void> _onSelectedGuardWeekOffDaysChanged(String? guardId) async {
    if (guardId == null || guardId.isEmpty) return;
    await _loadSelectedGuardWeekOffDays(guardId);
    _refreshLeaveDaysAfterWeekOffChange();
  }

  Future<void> _loadSelectedGuardWeekOffDays(String guardId) async {
    try {
      final listed = state.guardList.firstWhereOrNull((e) => e.id == guardId);
      var weekOffDays = listed?.guard?.weekOffDays ?? const <int>[];
      var joinDate = calendarJoinDay(listed?.guard?.joinDate);

      if (weekOffDays.isEmpty || joinDate == null) {
        final guardData = await processRequest(
          () => _guardRepository.getGuardOne(guardId: guardId, isPermission: true),
          loadingHandler: _loadingHandler.handleLoading,
        );
        weekOffDays = guardData?.guard?.weekOffDays ?? weekOffDays;
        joinDate = calendarJoinDay(guardData?.guard?.joinDate) ?? joinDate;
        if (guardData != null) {
          final updatedList = state.guardList.map((e) => e.id == guardId ? guardData : e).toList();
          emit(state.copyWith(guardList: updatedList, selectedWeekOffDays: weekOffDays));
          _setSubjectJoinDate(joinDate);
          return;
        }
      }

      emit(state.copyWith(selectedWeekOffDays: weekOffDays));
      _setSubjectJoinDate(joinDate);
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
    }
  }

  void _rememberSelfJoinDate(String? guardId) {
    final user = DependencyHelper.instance<LocalStorageService>().userData;
    final selfId = user?.id;
    final isSelf = guardId == null || guardId.isEmpty || (selfId != null && guardId == selfId);
    if (!isSelf) return;
    final joinDate = calendarJoinDay(user?.joinDate) ?? calendarJoinDay(user?.guardDetails?.joinDate);
    if (joinDate != null) _setSubjectJoinDate(joinDate);
  }

  void _setSubjectJoinDate(DateTime? joinDate) {
    emit(
      state.copyWith(
        selectedJoinDate: joinDate,
        clearSelectedJoinDate: joinDate == null,
      ),
    );
    _dropDatesBeforeJoin(joinDate);
  }

  void _dropDatesBeforeJoin(DateTime? joinDate) {
    if (joinDate == null || state.startDate.value.isEmpty) return;
    final start = DateTime.tryParse(state.startDate.value);
    if (start == null) return;
    final startDay = DateTime(start.year, start.month, start.day);
    if (!startDay.isBefore(joinDate)) return;
    emit(
      state.copyWith(
        startDate: const ExtraInput.dirty(''),
        endDate: const ExtraInput.dirty(''),
        dailyDurations: const {},
        leaveDaysCount: 0,
      ),
    );
  }

  bool _rejectIfBeforeJoinDate() {
    final joinDate = state.selectedJoinDate;
    if (joinDate == null) return false;
    final joinDay = DateTime(joinDate.year, joinDate.month, joinDate.day);
    bool isBeforeJoin(DateTime day) => DateTime(day.year, day.month, day.day).isBefore(joinDay);
    final start = DateTime.tryParse(state.startDate.value);
    final blocked = (start != null && isBeforeJoin(start)) || state.dailyDurations.keys.any(isBeforeJoin);
    if (!blocked) return false;
    final error = AppLocalizations.current.leaveBeforeJoinDate(DateFormat('dd MMM yyyy').format(joinDay));
    emit(state.copyWith(status: ProgressStatus.failed(error)));
    handleError(error, StackTrace.current);
    return true;
  }

  void _refreshLeaveDaysAfterWeekOffChange() {
    if (state.startDate.value.isEmpty || state.endDate.value.isEmpty) return;

    final start = DateTime.parse(state.startDate.value);
    final end = DateTime.parse(state.endDate.value);
    final workingDays = getWorkingDateRange(start, end, weekOffDays: weekOffDays);

    if (state.selectedIndex == LeaveType.fullDay.value) {
      final defaultMap = {for (final day in workingDays) DateTime(day.year, day.month, day.day): LeaveOptions.fullDay.getLocalizedValue()};
      emit(state.copyWith(dailyDurations: defaultMap, leaveDaysCount: workingDays.length.toDouble()));
      return;
    }

    final updated = <DateTime, String>{};
    for (final day in workingDays) {
      final normalizedKey = DateTime(day.year, day.month, day.day);
      updated[normalizedKey] = state.dailyDurations[normalizedKey] ?? LeaveOptions.fullDay.getLocalizedValue();
    }
    emit(state.copyWith(dailyDurations: updated, leaveDaysCount: _countDailyDurations(updated)));
  }

  double _durationDays(String label) {
    for (final option in LeaveOptions.values) {
      if (label != option.getLocalizedValue() && label != option.title) continue;
      if (option == LeaveOptions.fullDay) return 1.0;
      return 0.5;
    }
    return 0;
  }

  double _countDailyDurations(Map<DateTime, String> map) {
    return map.values.fold<double>(0.0, (sum, label) => sum + _durationDays(label));
  }

  void removeFile(int index) {
    final photoList = List<dynamic>.from(state.selectImageList);
    if (photoList[index] is String) {
      final removeList = List<dynamic>.from(state.removeSelectImageList);
      removeList.add(photoList[index]);
      emit(state.copyWith(removeSelectImageList: removeList.cast<String>()));
    }

    photoList.removeAt(index);
    emit(state.copyWith(selectImageList: photoList));
  }

  void addToFiles(List<dynamic> paths) {
    if (state.selectImageList.isNotEmpty) {
      emit(state.copyWith(selectImageList: List.from(state.selectImageList)..addAll(paths)));
    } else {
      emit(state.copyWith(selectImageList: paths));
    }
  }

  void setStartDate(
    DateTime date, {
    required TextEditingController leaveTypeController,
    required BuildContext context,
  }) {
    emit(state.copyWith(startDate: ExtraInput.dirty(date.toString())));

    if (state.endDate.value.isNotEmpty) {
      initDailyDurations(DateTime.parse(state.startDate.value), DateTime.parse(state.endDate.value), context);
    } else {
      initDailyDurations(DateTime.parse(state.startDate.value), date, context);
    }
    if (leaveTypeController.text.isNotEmpty || state.leaveType.value.isNotEmpty) {
      recalculateLeaveDaysCount(leaveTypeController: leaveTypeController);
    }
  }

  void setEndDate(
    DateTime date,
    double days, {
    required TextEditingController leaveTypeController,
    required BuildContext context,
  }) {
    final count = calculateDaysBetween(state.startDate.value, date.toString(), weekOffDays: weekOffDays).toDouble();
    emit(state.copyWith(endDate: ExtraInput.dirty(date.toString()), leaveDaysCount: count));
    initDailyDurations(DateTime.parse(state.startDate.value), date, context);
    if (leaveTypeController.text.isNotEmpty || state.leaveType.value.isNotEmpty) {
      recalculateLeaveDaysCount(leaveTypeController: leaveTypeController);
    }
  }

  void onSelectedIndexChanged(int value, BuildContext context) {
    double newLeaveDaysCount = state.leaveDaysCount;
    String fromHalfDay = state.fromCustomHalfDay;
    String toHalfDay = state.toCustomHalfDay;

    // Handle full day selection
    if (value == LeaveType.fullDay.value) {
      newLeaveDaysCount = calculateDaysBetween(
        state.startDate.value,
        state.endDate.value,
        weekOffDays: weekOffDays,
      ).toDouble();
      if (state.endDate.value.isNotEmpty) {
        initDailyDurations(DateTime.parse(state.startDate.value), DateTime.parse(state.endDate.value), context);
      }
    }

    // Always reset half-day options when changing leave type
    fromHalfDay = LeaveOptions.firstHalf.title;
    toHalfDay = LeaveOptions.secondHalf.title;

    emit(
      state.copyWith(
        selectedIndex: value,
        leaveDaysCount: newLeaveDaysCount,
        fromCustomHalfDay: fromHalfDay,
        toCustomHalfDay: toHalfDay,
      ),
    );
  }

  void recalculateLeaveDaysCount({required TextEditingController leaveTypeController}) {
    emit(state.copyWith(leaveDaysCount: _countDailyDurations(state.dailyDurations)));
  }

  Future<void> uploadLeaveDocuments(List<dynamic> paths, {bool isEdit = false}) async {
    try {
      final xFiles = paths.map<XFile>((e) => XFile(e.path as String)).toList();
      final result = await processRequest(
        () => _amazonRepository.uploadUserImagesToS3(images: xFiles, folderType: 'document'),
        loadingHandler: _loadingHandler.handleLoading,
      );
      final responses = <UploadFileResponse>[];
      for (final file in result!) {
        final bytes = await file.xFile?.readAsBytes();
        final fileName = path.basename(file.xFile!.name);
        responses.add(UploadFileResponse(path: file.filename!, name: fileName, size: bytes?.length, type: 'document'));
      }
      emit(state.copyWith(leaveDocument: responses));
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
    }
  }

  bool get _isEditingExistingLeave => (args?.moduleType ?? FormActionType.add.value) == FormActionType.edit.value;

  DateTime get _companyToday {
    final now = getTimezoneCurrentDate(_commonRepository.getCompanyTimeZone());
    return DateTime(now.year, now.month, now.day);
  }

  bool get _advanceNoticeNotMet => state.advanceNoticeViolation(_companyToday) != null;

  bool get _scheduleBlocksApply => leaveScheduleBlocksApply(
    showWarnings: showsGuardSiteScheduleWarning,
    isEdit: _isEditingExistingLeave,
    schedulesLoaded: state.subjectSchedulesLoaded,
    schedules: state.subjectSchedules,
    startValue: state.startDate.value,
    endValue: state.endDate.value,
    weekOffDays: state.selectedWeekOffDays,
    timezone: _commonRepository.getCompanyTimeZone(),
  );

  bool get _zeroLeaveBalance {
    final user = DependencyHelper.instance<LocalStorageService>().userData;
    final personalLeave = isPersonalSiteSupervisorLeave(
      userType: user?.userType,
      currentUserId: user?.id,
      leave: args,
    );
    final hasSelectedPerson =
        user?.userType == UserType.guard.value || personalLeave || state.guard.value.trim().isNotEmpty;
    return hasZeroLeaveBalance(
      isEdit: _isEditingExistingLeave,
      isLoading: state.isLoading,
      hasSelectedPerson: hasSelectedPerson,
      leaveTypeData: state.leaveTypeData,
    );
  }

  bool get _hasDisplayedLeaveError => _scheduleBlocksApply || _zeroLeaveBalance;

  /// Employee and site supervisor must meet the leave type's advance-notice rule.
  bool get _enforcesAdvanceNotice {
    final userType = DependencyHelper.instance<LocalStorageService>().userData?.userType;
    return userType == UserType.guard.value || userType == UserType.siteSupervisor.value;
  }

  Future<void> submitEntry() async {
    if (_isEditingExistingLeave) {
      await _updateOwnLeave();
      return;
    }

    if (state.isNotValid || state.isDocumentMissing || _advanceNoticeNotMet || _hasDisplayedLeaveError) return;
    if (_rejectIfBeforeJoinDate()) return;
    emit(state.copyWith(status: const ProgressStatus.processing()));

    if (state.selectImageList.isNotEmpty) {
      final uploadList = state.selectImageList.where((e) => e.runtimeType != String).toList();
      await uploadLeaveDocuments(uploadList);
    }

    final companyLeaveType = state.leaveTypesList.firstWhereOrNull((e) => e.leaveName == state.leaveType.value);
    final companyLeaveTypeId = companyLeaveType?.id;
    final leaveTypeValue = companyLeaveType?.leaveType ?? LeaveRequestType.unpaid.value;

    final leaveDate = convertMapToLeaveDates(state.dailyDurations);
    try {
      final result = await processRequest(
        () => _leaveRepository.applyLeave(
          leaveType: leaveTypeValue,
          leaveDate: leaveDate,
          reason: state.note.value.trim(),
          attachments: state.leaveDocument ?? [],
          companyLeaveTypeId: companyLeaveTypeId,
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

  Future<void> _updateOwnLeave() async {
    if (state.isNotValid || state.isDocumentMissing || _advanceNoticeNotMet || _hasDisplayedLeaveError) return;
    if (_rejectIfBeforeJoinDate()) return;
    emit(state.copyWith(status: const ProgressStatus.processing()));

    if (!isLeaveDataEdited()) {
      emit(state.copyWith(status: const ProgressStatus.success(true)));
      return;
    }

    final leaveId = args?.id?.trim() ?? '';
    if (leaveId.isEmpty) {
      final error = AppLocalizations.current.noLeaveListFound;
      emit(state.copyWith(status: ProgressStatus.failed(error)));
      handleError(error, StackTrace.current);
      return;
    }

    final companyLeaveType = state.leaveTypesList.firstWhereOrNull((e) => e.leaveName == state.leaveType.value);
    final companyLeaveTypeId = companyLeaveType?.id;
    final leaveTypeValue = companyLeaveType?.leaveType ?? LeaveRequestType.unpaid.value;
    final leaveDate = convertMapToLeaveDates(state.dailyDurations);

    if (state.selectImageList.isNotEmpty) {
      final uploadList = state.selectImageList.where((e) => e.runtimeType != String).toList();
      if (uploadList.isNotEmpty) {
        await uploadLeaveDocuments(uploadList);
      }
    }

    if (state.removeSelectImageList.isNotEmpty) {
      removeImagesIdListUpdate();
    }

    try {
      final result = await processRequest(
        () => _leaveRepository.updateLeave(
          id: leaveId,
          leaveType: leaveTypeValue,
          leaveDate: leaveDate,
          reason: state.note.value.trim(),
          attachments: state.leaveDocument ?? [],
          removeAttachments: state.removeSelectImageList,
          companyLeaveTypeId: companyLeaveTypeId,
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

  Future<void> applyCompanyLeave() async {
    if (state.isNotValid || state.isDocumentMissing || _hasDisplayedLeaveError) return;
    if (_enforcesAdvanceNotice && _advanceNoticeNotMet) return;
    if (_rejectIfBeforeJoinDate()) return;
    emit(state.copyWith(status: const ProgressStatus.processing()));

    if (state.selectImageList.isNotEmpty) {
      final uploadList = state.selectImageList.where((e) => e.runtimeType != String).toList();
      await uploadLeaveDocuments(uploadList);
    }

    final companyLeaveType = state.leaveTypesList.firstWhereOrNull((e) => e.leaveName == state.leaveType.value);
    final companyLeaveTypeId = companyLeaveType?.id;
    final leaveTypeValue = companyLeaveType?.leaveType ?? LeaveRequestType.unpaid.value;

    final assigneeId = _selectedSubjectId();
    if (assigneeId == null || assigneeId.isEmpty) {
      final error = _isSupervisorSubject
          ? AppLocalizations.current.selectSiteSupervisor
          : AppLocalizations.current.selectEmployee;
      emit(state.copyWith(status: ProgressStatus.failed(error)));
      handleError(error, StackTrace.current);
      return;
    }

    final leaveDate = convertMapToLeaveDates(state.dailyDurations);
    try {
      final result = await processRequest(
        () => _leaveRepository.applyLeave(
          assigneeId: assigneeId,
          leaveType: leaveTypeValue,
          leaveDate: leaveDate,
          reason: state.note.value.trim(),
          attachments: state.leaveDocument ?? [],
          companyLeaveTypeId: companyLeaveTypeId,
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

  List<LeaveDate> convertMapToLeaveDates(Map<DateTime, String> map) {
    return map.entries.map((entry) {
      final date = entry.key;
      final durationLabel = entry.value;

      final matchingOption = LeaveOptions.values.firstWhere(
        (e) => e.getLocalizedValue() == durationLabel,
        orElse: () => LeaveOptions.fullDay,
      );

      return LeaveDate(date: DateFormat('yyyy-MM-dd').format(date), durationType: matchingOption.value);
    }).toList();
  }

  void removeImagesIdListUpdate() {
    final removeSelectedIds = state.leaveDocuments
        .where((doc) => state.removeSelectImageList.contains(doc.fileUrl))
        .map((doc) => doc.id)
        .toList();

    emit(state.copyWith(removeSelectImageList: removeSelectedIds));
  }

  bool isLeaveDataEdited() {
    final timezone = _commonRepository.getCompanyTimeZone();
    final original = state.args;
    if (original == null) return false;

    bool changed(bool condition) {
      return condition;
    }

    final selectedLeaveType = state.leaveTypesList.firstWhereOrNull((e) => e.leaveName == state.leaveType.value);
    final currentLeaveTypeVal = selectedLeaveType?.leaveType;
    final companyLeaveTypeId = selectedLeaveType?.id;
    final bool noteChanged = changed(original.reason != state.note.value);
    final bool leaveTypeChanged = changed(original.leaveType?.value != currentLeaveTypeVal);
    final bool companyLeaveTypeChanged = changed(original.companyLeaveTypeId != companyLeaveTypeId);
    final bool leaveDaysCountChanged = changed(original.totalDays != state.leaveDaysCount);
    final bool leaveStartChanged = changed(
      (DateTime.tryParse(
            original.leaveDate?.first.date ?? '',
          ))?.convertUtcToZone(timezone, 'yyyy-MM-dd HH:mm:ss.SSS') !=
          state.startDate.value,
    );
    final bool leaveEndChanged = changed(
      (DateTime.tryParse(original.leaveDate?.last.date ?? ''))?.convertUtcToZone(timezone, 'yyyy-MM-dd HH:mm:ss.SSS') !=
          state.endDate.value,
    );

    final bool documentsChanged = changed(
      state.selectImageList.any((e) => e is! String) ||
          state.selectImageList.length != original.attachments.length,
    );
    final bool durationsChanged = _leaveDurationsChanged(timezone);

    return noteChanged ||
        leaveTypeChanged ||
        companyLeaveTypeChanged ||
        leaveDaysCountChanged ||
        leaveStartChanged ||
        leaveEndChanged ||
        documentsChanged ||
        durationsChanged;
  }

  String _editedLeaveTypeLabel(LeaveRequestType leaveType) {
    final leaveName = args?.leaveName?.trim();
    if (leaveName != null && leaveName.isNotEmpty) return leaveName;
    return leaveType.getLocalizedValue();
  }

  String _leaveCalendarDay(DateTime date) => DateFormat('yyyy-MM-dd').format(DateTime(date.year, date.month, date.day));

  bool _leaveDurationsChanged(String timezone) {
    final originalByDay = <String, int>{};
    for (final leave in state.args?.leaveDate ?? const <LeaveDate>[]) {
      final parsed = DateTime.tryParse(leave.date ?? '');
      if (parsed == null) continue;
      final local = parsed.toCompanyTimeZone(timezone);
      originalByDay[_leaveCalendarDay(local)] = leave.durationType ?? LeaveOptions.fullDay.value;
    }

    final currentByDay = <String, int>{
      for (final leave in convertMapToLeaveDates(state.dailyDurations))
        if (leave.date != null) leave.date!: leave.durationType ?? LeaveOptions.fullDay.value,
    };

    if (originalByDay.length != currentByDay.length) return true;
    for (final entry in currentByDay.entries) {
      if (originalByDay[entry.key] != entry.value) return true;
    }
    return false;
  }

  Future<void> updateCompanyLeave() async {
    if (state.isNotValid || state.isDocumentMissing || _hasDisplayedLeaveError) return;
    if (_enforcesAdvanceNotice && _advanceNoticeNotMet) return;
    if (_rejectIfBeforeJoinDate()) return;
    emit(state.copyWith(status: const ProgressStatus.processing()));

    if (isLeaveDataEdited()) {
      final companyLeaveType = state.leaveTypesList.firstWhereOrNull((e) => e.leaveName == state.leaveType.value);
      final companyLeaveTypeId = companyLeaveType?.id;
      final leaveTypeValue = companyLeaveType?.leaveType ?? LeaveRequestType.unpaid.value;

      final assigneeId = _selectedSubjectId();
      if (assigneeId == null || assigneeId.isEmpty) {
        final error = _isSupervisorSubject
            ? AppLocalizations.current.selectSiteSupervisor
            : AppLocalizations.current.selectEmployee;
        emit(state.copyWith(status: ProgressStatus.failed(error)));
        handleError(error, StackTrace.current);
        return;
      }

      final leaveDate = convertMapToLeaveDates(state.dailyDurations);

      if (state.selectImageList.isNotEmpty) {
        final uploadList = state.selectImageList.where((e) => e.runtimeType != String).toList();
        if (uploadList.isNotEmpty) {
          await uploadLeaveDocuments(uploadList);
        }
      }

      if (state.removeSelectImageList.isNotEmpty) {
        removeImagesIdListUpdate();
      }

      try {
        final result = await processRequest(
          () => _leaveRepository.updateLeave(
            id: args?.id ?? '',
            assigneeId: assigneeId,
            leaveType: leaveTypeValue,
            leaveDate: leaveDate,
            reason: state.note.value.trim(),
            attachments: state.leaveDocument ?? [],
            removeAttachments: state.removeSelectImageList,
            companyLeaveTypeId: companyLeaveTypeId,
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
    } else {
      emit(state.copyWith(status: const ProgressStatus.success(true)));
    }
  }

  void clearDates() {
    emit(state.copyWith(endDate: const ExtraInput.dirty(''), startDate: const ExtraInput.dirty('')));
  }
}

/// Calendar day of a join date, without shifting a date-only value across timezones.
DateTime? calendarJoinDay(Object? value) {
  if (value is DateTime) {
    return DateTime(value.year, value.month, value.day);
  }
  if (value is! String) return null;
  final match = RegExp(r'^(\d{4})-(\d{2})-(\d{2})').firstMatch(value.trim());
  if (match == null) return null;
  final year = int.tryParse(match.group(1)!);
  final month = int.tryParse(match.group(2)!);
  final day = int.tryParse(match.group(3)!);
  if (year == null || month == null || day == null) return null;
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  return DateTime(year, month, day);
}
