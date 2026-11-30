import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:intl/intl.dart';
import 'package:security_saas/src/core/base/exceptions.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/model/shifting_model.dart';
import 'package:security_saas/src/data/repository/guard_repository.dart';
import 'package:security_saas/src/data/repository/shifting_repository.dart';
import 'package:security_saas/src/data/repository/site_supervisor_repository.dart';
import 'package:security_saas/src/data/services/network/response/schedule_response.dart';
import 'package:security_saas/src/data/services/network/response/site_supervisor_response.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/common/list/list_screen.dart';
import 'package:security_saas/src/utils/enum.dart';
import 'package:security_saas/src/utils/guard_selection.dart';

class ChangeSchedulePeriodArgs {
  const ChangeSchedulePeriodArgs({
    required this.assigneeUserType,
    this.schedulingId,
    this.assigneeId,
    this.assigneeName,
    this.siteId,
    this.siteName,
    this.scheduleFromDate,
    this.scheduleToDate,
    this.shiftStartTime,
    this.lockedToSchedule = false,
  });

  final int assigneeUserType;
  final String? schedulingId;
  final String? assigneeId;
  final String? assigneeName;
  final String? siteId;
  final String? siteName;
  final String? scheduleFromDate;
  final String? scheduleToDate;

  /// Shift start HH:mm, used to lock a day whose shift has already begun.
  final String? shiftStartTime;
  final bool lockedToSchedule;
}

String formatCompanyYmd(DateTime date) {
  final year = date.year.toString().padLeft(4, '0');
  final month = date.month.toString().padLeft(2, '0');
  final day = date.day.toString().padLeft(2, '0');
  return '$year-$month-$day';
}

String companyTodayYmd(String timezone) {
  final now = getTimezoneCurrentDate(timezone);
  return formatCompanyYmd(now);
}

String? scheduleDateYmd(DateTime? date, String timezone) {
  if (date == null) return null;
  final value = date.convertUtcToZone(timezone, 'yyyy-MM-dd');
  if (value.isEmpty || value == '-') return null;
  return value;
}

/// True once today's shift start has passed in the company timezone.
bool scheduleShiftHasStarted({
  required String? fromDateYmd,
  required String? shiftStartTime,
  required String todayYmd,
  required DateTime nowInCompanyZone,
}) {
  if (fromDateYmd == null || fromDateYmd.isEmpty) return true;
  if (fromDateYmd.compareTo(todayYmd) > 0) return false;
  final match = RegExp(r'^(\d{1,2}):(\d{2})').firstMatch(shiftStartTime ?? '');
  if (match == null) return true;
  final start = DateTime(
    nowInCompanyZone.year,
    nowInCompanyZone.month,
    nowInCompanyZone.day,
    int.parse(match.group(1)!),
    int.parse(match.group(2)!),
  );
  final now = DateTime(
    nowInCompanyZone.year,
    nowInCompanyZone.month,
    nowInCompanyZone.day,
    nowInCompanyZone.hour,
    nowInCompanyZone.minute,
  );
  return !now.isBefore(start);
}

/// First date a period change may use.
/// After today's shift has started, today stays locked and the next day is the earliest.
String changePeriodMinYmd({
  required String todayYmd,
  String? scheduleFromYmd,
  String? shiftStartTime,
  required DateTime nowInCompanyZone,
}) {
  var earliest = todayYmd;
  final from = scheduleFromYmd?.trim() ?? '';
  if (from.isNotEmpty &&
      scheduleShiftHasStarted(
        fromDateYmd: from,
        shiftStartTime: shiftStartTime,
        todayYmd: todayYmd,
        nowInCompanyZone: nowInCompanyZone,
      )) {
    final today = DateFormat('yyyy-MM-dd').parse(todayYmd);
    earliest = formatCompanyYmd(DateTime(today.year, today.month, today.day + 1));
  }
  if (from.isNotEmpty && from.compareTo(earliest) > 0) {
    earliest = from;
  }
  return earliest;
}

class _PersonOption {
  const _PersonOption({required this.id, required this.label});

  final String id;
  final String label;
}

class _OverlappingSchedule {
  const _OverlappingSchedule({required this.id, required this.label});

  final String id;
  final String label;
}

enum _ShiftPickMode { old, addNew }

const _standardShiftThemes = {'Morning', 'Afternoon', 'Evening'};

bool _isCustomShiftName(String name) => RegExp(r'^Custom\b', caseSensitive: false).hasMatch(name.trim());

List<ShiftingModel> _sortShiftsCustomLast(List<ShiftingModel> shifts) {
  final sorted = [...shifts];
  sorted.sort((a, b) {
    final aCustom = _isCustomShiftName(a.shiftName ?? '') ? 1 : 0;
    final bCustom = _isCustomShiftName(b.shiftName ?? '') ? 1 : 0;
    return aCustom.compareTo(bCustom);
  });
  return sorted;
}

class ChangeSchedulePeriodView extends StatefulWidget {
  const ChangeSchedulePeriodView({super.key, required this.args, this.peopleListPath});

  final ChangeSchedulePeriodArgs args;

  /// Common-list route used while this dialog is open on the schedule list.
  final String? peopleListPath;

  @override
  State<ChangeSchedulePeriodView> createState() => _ChangeSchedulePeriodViewState();
}

class _ChangeSchedulePeriodViewState extends State<ChangeSchedulePeriodView> {
  final _peopleController = TextEditingController();
  final _fromDateController = TextEditingController();
  final _toDateController = TextEditingController();
  final _startTimeController = TextEditingController();
  final _endTimeController = TextEditingController();

  late String _timezone;
  late int _assigneeUserType;
  List<SiteData> _sites = [];
  List<GuardResponseData> _guards = [];
  List<SiteSupervisorListItem> _supervisors = [];
  String? _siteId;
  String? _siteLabel;
  List<String> _selectedIds = [];
  String _startTime = '';
  String _endTime = '';
  String _fromDate = '';
  String _toDate = '';
  String? _schedulingId;
  List<_OverlappingSchedule> _overlappingSchedules = [];
  _ShiftPickMode _shiftPickMode = _ShiftPickMode.old;
  List<ShiftingModel> _siteShifts = [];
  String? _selectedShiftId;
  String _shiftName = '';
  Map<String, String> _errors = {};
  bool _loading = true;
  bool _loadingSchedules = false;
  bool _loadingShifts = false;
  bool _submitting = false;
  int _scheduleRequestId = 0;
  int _shiftRequestId = 0;

  bool get _locked => widget.args.lockedToSchedule;

  bool get _isSupervisor => _assigneeUserType == UserType.siteSupervisor.value;

  @override
  void initState() {
    super.initState();
    _timezone = RepositoryProvider.of<CommonRepository>(context).getCompanyTimeZone();
    _assigneeUserType = widget.args.assigneeUserType == UserType.siteSupervisor.value
        ? UserType.siteSupervisor.value
        : UserType.guard.value;
    _siteId = widget.args.siteId;
    if (_locked) _schedulingId = widget.args.schedulingId;
    if (_locked && (widget.args.assigneeId?.trim().isNotEmpty ?? false)) {
      _selectedIds = [widget.args.assigneeId!.trim()];
      _peopleController.text = widget.args.assigneeName?.trim() ?? '';
    }
    WidgetsBinding.instance.addPostFrameCallback((_) => _load());
  }

  @override
  void dispose() {
    _peopleController.dispose();
    _fromDateController.dispose();
    _toDateController.dispose();
    _startTimeController.dispose();
    _endTimeController.dispose();
    super.dispose();
  }

  Future<void> _load() async {
    final companyRepository = RepositoryProvider.of<CompanyRepository>(context);
    final guardRepository = RepositoryProvider.of<GuardRepository>(context);
    final siteSupervisorRepository = RepositoryProvider.of<SiteSupervisorRepository>(context);
    try {
      final sites = await companyRepository.getSiteList(page: 0, limit: 0, isActive: ActiveStatus.active.value);
      final guards = await guardRepository.getGuardList(page: 0, isActive: ActiveStatus.active.value);
      final supervisors = await siteSupervisorRepository.fetchList(
        page: 0,
        limit: 0,
        isActive: ActiveStatus.active.value,
        isPermission: true,
      );
      if (!mounted) return;
      setState(() {
        _sites = _withLockedSite(sites);
        _guards = guards;
        _supervisors = supervisors.where((item) => item.id.isNotEmpty).toList();
        _siteLabel = _labelForSite(_siteId);
        _loading = false;
      });
      if ((_siteId ?? '').isNotEmpty) _loadShifts();
    } catch (error) {
      if (!mounted) return;
      setState(() => _loading = false);
      showErrorMessage(context: context, content: _apiMessage(error, context.localizations));
    }
  }

  List<SiteData> _withLockedSite(List<SiteData> sites) {
    final siteId = widget.args.siteId?.trim() ?? '';
    if (siteId.isEmpty || sites.any((site) => site.id == siteId)) return sites;
    return [
      SiteData(id: siteId, name: widget.args.siteName?.trim().isNotEmpty == true ? widget.args.siteName : siteId),
      ...sites,
    ];
  }

  String? _labelForSite(String? siteId) {
    final match = _sites.where((site) => site.id == siteId).toList();
    if (match.length != 1) return null;
    final label = match.first.nameWithEmail;
    return label.isEmpty ? null : label;
  }

  List<_PersonOption> get _people {
    if (_isSupervisor) {
      final counts = <String, int>{};
      final bases = _supervisors.map(_supervisorBase).toList();
      for (final base in bases) {
        counts[base] = (counts[base] ?? 0) + 1;
      }
      return [
        for (var i = 0; i < _supervisors.length; i++)
          if (bases[i].isNotEmpty)
            _PersonOption(id: _supervisors[i].id, label: _uniqueLabel(bases[i], _supervisors[i].id, counts)),
      ];
    }
    final labels = guardPickerItems(_guards);
    return [
      for (final label in labels)
        if ((findGuardBySelection(_guards, label)?.id ?? '').isNotEmpty)
          _PersonOption(id: findGuardBySelection(_guards, label)!.id!, label: label),
    ];
  }

  String _supervisorBase(SiteSupervisorListItem item) {
    final name = item.name?.trim() ?? '';
    final email = item.email?.trim() ?? '';
    if (name.isNotEmpty && email.isNotEmpty) return '$name ($email)';
    return name.isNotEmpty ? name : email;
  }

  String _uniqueLabel(String base, String id, Map<String, int> counts) {
    if ((counts[base] ?? 0) <= 1) return base;
    final suffix = id.length > 6 ? id.substring(id.length - 6) : id;
    return '$base · $suffix';
  }

  String get _todayYmd => companyTodayYmd(_timezone);

  String get _periodMinYmd {
    if (!_locked) return _todayYmd;
    final from = widget.args.scheduleFromDate ?? '';
    if (from.isEmpty) return _todayYmd;
    return changePeriodMinYmd(
      todayYmd: _todayYmd,
      scheduleFromYmd: from,
      shiftStartTime: widget.args.shiftStartTime,
      nowInCompanyZone: getTimezoneCurrentDate(_timezone),
    );
  }

  String? get _periodMaxYmd {
    if (!_locked) return null;
    final to = widget.args.scheduleToDate ?? '';
    return to.isEmpty ? null : to;
  }

  DateTime _parseYmd(String value) => DateFormat('yyyy-MM-dd').parse(value);

  String _displayDate(String ymd) {
    if (ymd.isEmpty) return '';
    return DateFormat('dd/MM/yyyy').format(_parseYmd(ymd));
  }

  void _setFromDate(String ymd) {
    _fromDate = ymd;
    _fromDateController.text = _displayDate(ymd);
    if (_toDate.isNotEmpty && _toDate.compareTo(ymd) < 0) {
      _toDate = '';
      _toDateController.clear();
    }
  }

  void _setToDate(String ymd) {
    _toDate = ymd;
    _toDateController.text = _displayDate(ymd);
  }

  Future<void> _pickDate({required bool isFrom}) async {
    final minYmd = isFrom ? _periodMinYmd : (_fromDate.isNotEmpty ? _fromDate : _periodMinYmd);
    final maxYmd = _periodMaxYmd;
    final firstDate = _parseYmd(minYmd);
    var lastDate = maxYmd == null ? DateTime(2100, 1, 1) : _parseYmd(maxYmd);
    if (lastDate.isBefore(firstDate)) {
      showErrorMessage(context: context, content: context.localizations.cannotChangePastPeriod);
      return;
    }
    final current = isFrom ? _fromDate : _toDate;
    var initialDate = current.isNotEmpty ? _parseYmd(current) : firstDate;
    if (initialDate.isBefore(firstDate)) initialDate = firstDate;
    if (initialDate.isAfter(lastDate)) initialDate = lastDate;
    final picked = await showDatePicker(
      context: context,
      initialDate: initialDate,
      firstDate: firstDate,
      lastDate: lastDate,
      initialEntryMode: DatePickerEntryMode.calendarOnly,
    );
    if (picked == null || !mounted) return;
    setState(() {
      if (isFrom) {
        _setFromDate(formatCompanyYmd(picked));
        _errors.remove('fromDate');
      } else {
        _setToDate(formatCompanyYmd(picked));
        _errors.remove('toDate');
      }
    });
    _refreshOverlappingSchedules();
  }

  Future<void> _pickTime({required bool isStart}) async {
    final current = isStart ? _startTime : _endTime;
    TimeOfDay initial = TimeOfDay.now();
    final match = RegExp(r'^(\d{1,2}):(\d{2})').firstMatch(current);
    if (match != null) {
      initial = TimeOfDay(hour: int.parse(match.group(1)!), minute: int.parse(match.group(2)!));
    }
    final picked = await showTimePicker(
      context: context,
      initialTime: initial,
      initialEntryMode: TimePickerEntryMode.dialOnly,
      builder: (context, child) {
        return MediaQuery(data: MediaQuery.of(context).copyWith(alwaysUse24HourFormat: false), child: child!);
      },
    );
    if (picked == null || !mounted) return;
    setState(() {
      _applyHm(
        isStart: isStart,
        value: '${picked.hour.toString().padLeft(2, '0')}:${picked.minute.toString().padLeft(2, '0')}',
      );
      _errors.remove(isStart ? 'startTime' : 'endTime');
    });
  }

  void _applyHm({required bool isStart, required String value}) {
    final match = RegExp(r'^(\d{1,2}):(\d{2})').firstMatch(value.trim());
    if (match == null) {
      if (isStart) {
        _startTime = '';
        _startTimeController.clear();
      } else {
        _endTime = '';
        _endTimeController.clear();
      }
      return;
    }
    final hour = int.parse(match.group(1)!);
    final minute = int.parse(match.group(2)!);
    final normalized = '${hour.toString().padLeft(2, '0')}:${minute.toString().padLeft(2, '0')}';
    final display = MaterialLocalizations.of(context).formatTimeOfDay(TimeOfDay(hour: hour, minute: minute));
    if (isStart) {
      _startTime = normalized;
      _startTimeController.text = display;
    } else {
      _endTime = normalized;
      _endTimeController.text = display;
    }
  }

  void _clearShiftFields() {
    _selectedShiftId = null;
    _shiftName = '';
    _startTime = '';
    _endTime = '';
    _startTimeController.clear();
    _endTimeController.clear();
    _errors.remove('shiftId');
    _errors.remove('shiftName');
    _errors.remove('startTime');
    _errors.remove('endTime');
  }

  void _applyShiftPickMode(_ShiftPickMode mode) {
    if ((_siteId ?? '').isEmpty) {
      showErrorMessage(context: context, content: context.localizations.pleaseSelectSiteFirst);
      return;
    }
    if (mode == _shiftPickMode) return;
    setState(() {
      _shiftPickMode = mode;
      _clearShiftFields();
    });
  }

  Future<void> _loadShifts() async {
    final requestId = ++_shiftRequestId;
    final siteId = _siteId?.trim() ?? '';
    if (siteId.isEmpty) {
      if (!mounted) return;
      setState(() {
        _siteShifts = [];
        _loadingShifts = false;
      });
      return;
    }
    setState(() => _loadingShifts = true);
    try {
      final shifts = await RepositoryProvider.of<ShiftingRepository>(context).getShiftList(
        page: 0,
        limit: 0,
        siteId: siteId,
        isActive: ActiveStatus.active.value,
      );
      if (!mounted || requestId != _shiftRequestId) return;
      setState(() {
        _siteShifts = _sortShiftsCustomLast(shifts.where((shift) => shift.id.isNotEmpty).toList());
        _loadingShifts = false;
      });
    } catch (_) {
      if (!mounted || requestId != _shiftRequestId) return;
      setState(() {
        _siteShifts = [];
        _loadingShifts = false;
      });
    }
  }

  void _applyExistingShift(ShiftingModel shift) {
    setState(() {
      _selectedShiftId = shift.id;
      _shiftName = shift.shiftName?.trim() ?? '';
      _applyHm(isStart: true, value: shift.startTime ?? '');
      _applyHm(isStart: false, value: shift.endTime ?? '');
      _errors.remove('shiftId');
      _errors.remove('startTime');
      _errors.remove('endTime');
    });
  }

  void _applyShiftTheme(String theme) {
    final match = _siteShifts.firstWhereOrNull(
      (shift) =>
          (shift.shiftName ?? '').trim().toLowerCase() == theme.toLowerCase() &&
          (shift.startTime ?? '').trim().isNotEmpty &&
          (shift.endTime ?? '').trim().isNotEmpty,
    );
    setState(() {
      _shiftName = theme;
      _selectedShiftId = null;
      _errors.remove('shiftName');
      if (match != null) {
        _applyHm(isStart: true, value: match.startTime ?? '');
        _applyHm(isStart: false, value: match.endTime ?? '');
        _errors.remove('startTime');
        _errors.remove('endTime');
      } else {
        _startTime = '';
        _endTime = '';
        _startTimeController.clear();
        _endTimeController.clear();
      }
    });
  }

  String _format12(String? time) {
    final raw = time?.trim() ?? '';
    if (raw.isEmpty) return '';
    try {
      return DateFormat('hh:mm a').format(DateFormat('HH:mm').parse(raw));
    } catch (_) {
      return raw;
    }
  }

  String _shiftOptionLabel(ShiftingModel shift) {
    final name = shift.shiftName?.trim() ?? '';
    final start = _format12(shift.startTime);
    final end = _format12(shift.endTime);
    if (start.isNotEmpty && end.isNotEmpty) return '$name ($start - $end)';
    return name;
  }

  List<({ShiftingModel shift, String label})> get _shiftOptions {
    final raw = [
      for (final shift in _siteShifts) (shift: shift, label: _shiftOptionLabel(shift)),
    ];
    final counts = <String, int>{};
    for (final item in raw) {
      counts[item.label] = (counts[item.label] ?? 0) + 1;
    }
    final seen = <String, int>{};
    return [
      for (final item in raw)
        if ((counts[item.label] ?? 0) <= 1)
          item
        else
          (shift: item.shift, label: _nextDuplicateLabel(item.label, seen)),
    ];
  }

  String? get _periodShiftName {
    final themeName = _shiftName.trim();
    final preferTheme =
        _shiftPickMode == _ShiftPickMode.addNew ||
        (_standardShiftThemes.contains(themeName) && !_isCustomShiftName(themeName));
    return preferTheme && themeName.isNotEmpty ? themeName : null;
  }

  Future<void> _pickPeople() async {
    if (_locked) return;
    final options = _people;
    final selectedLabels = options.where((item) => _selectedIds.contains(item.id)).map((item) => item.label).toList();
    final l10n = context.localizations;
    final currentPath = widget.peopleListPath ?? GoRouterState.of(context).uri.path;
    final listPath = widget.peopleListPath != null
        ? currentPath
        : (currentPath.endsWith('/change-period')
              ? '$currentPath/common-list'
              : '$currentPath/change-period/common-list');
    final value = await context.push(
      listPath,
      extra: CommonListArgs(
        data: options.map((item) => item.label).toList(),
        title: _isSupervisor ? l10n.siteSupervisor : l10n.employeeListTitle,
        isMultiSelect: true,
        multipleSelectedItems: selectedLabels,
      ),
    );
    if (value is! List || !mounted) return;
    final labels = value.whereType<String>().toSet();
    setState(() {
      _selectedIds = options.where((item) => labels.contains(item.label)).map((item) => item.id).toList();
      _peopleController.text = options
          .where((item) => _selectedIds.contains(item.id))
          .map((item) => item.label)
          .join(', ');
      _errors.remove('assigneeIds');
    });
    _refreshOverlappingSchedules();
  }

  bool get _canFetchOverlappingSchedules =>
      !_locked &&
      _selectedIds.length == 1 &&
      (_siteId?.isNotEmpty ?? false) &&
      _fromDate.isNotEmpty &&
      _toDate.isNotEmpty &&
      _fromDate.compareTo(_toDate) <= 0;

  Future<void> _refreshOverlappingSchedules() async {
    final requestId = ++_scheduleRequestId;
    if (!_canFetchOverlappingSchedules) {
      if (!mounted) return;
      setState(() {
        _overlappingSchedules = [];
        _schedulingId = _locked ? widget.args.schedulingId : null;
        _loadingSchedules = false;
      });
      return;
    }

    final assigneeId = _selectedIds.first;
    final siteId = _siteId;
    final fromDate = _fromDate;
    final toDate = _toDate;
    final previousId = _schedulingId;
    setState(() => _loadingSchedules = true);
    try {
      final rows = await RepositoryProvider.of<CompanyRepository>(context).getScheduleList(
        page: 1,
        limit: 100,
        guardId: assigneeId,
        siteId: siteId,
        isCancel: CancelStatus.active.value,
        assigneeUserType: _assigneeUserType,
      );
      if (!mounted || requestId != _scheduleRequestId) return;
      final raw = <_OverlappingSchedule>[];
      for (final row in rows) {
        if (row.isCancel == CancelStatus.cancel.value) continue;
        final id = row.id?.trim() ?? '';
        final from = scheduleDateYmd(row.fromDate, _timezone);
        final to = scheduleDateYmd(row.toDate, _timezone);
        if (id.isEmpty || from == null || to == null) continue;
        if (from.compareTo(toDate) > 0 || to.compareTo(fromDate) < 0) continue;
        raw.add(_OverlappingSchedule(id: id, label: _scheduleOptionLabel(row, from, to)));
      }
      final options = _withUniqueLabels(raw);
      final stillSelected = options.any((item) => item.id == previousId);
      String? nextId;
      if (options.length == 1) {
        nextId = options.first.id;
      } else if (stillSelected) {
        nextId = previousId;
      }
      setState(() {
        _overlappingSchedules = options;
        _loadingSchedules = false;
        _schedulingId = nextId;
        _errors.remove('schedulingId');
      });
    } catch (_) {
      if (!mounted || requestId != _scheduleRequestId) return;
      setState(() {
        _overlappingSchedules = [];
        _schedulingId = null;
        _loadingSchedules = false;
      });
    }
  }

  List<_OverlappingSchedule> _withUniqueLabels(List<_OverlappingSchedule> items) {
    final counts = <String, int>{};
    for (final item in items) {
      counts[item.label] = (counts[item.label] ?? 0) + 1;
    }
    final seen = <String, int>{};
    return [
      for (final item in items)
        if ((counts[item.label] ?? 0) <= 1)
          item
        else
          _OverlappingSchedule(id: item.id, label: _nextDuplicateLabel(item.label, seen)),
    ];
  }

  String _nextDuplicateLabel(String label, Map<String, int> seen) {
    final next = (seen[label] ?? 0) + 1;
    seen[label] = next;
    return '$label ($next)';
  }

  String _scheduleOptionLabel(ScheduleResponseData row, String fromYmd, String toYmd) {
    final shiftName = row.shift?.shiftName?.trim() ?? '';
    final times = [row.shift?.startTime, row.shift?.endTime].whereType<String>().where((value) => value.isNotEmpty);
    final shiftLabel = shiftName.isNotEmpty ? shiftName : times.join(' - ');
    final range = '${_dashDate(fromYmd)} – ${_dashDate(toYmd)}';
    return shiftLabel.isEmpty ? range : '$shiftLabel ($range)';
  }

  String _dashDate(String ymd) => DateFormat('dd-MM-yyyy').format(_parseYmd(ymd));

  bool _validate(AppLocalizations l10n) {
    final errors = <String, String>{};
    if ((_siteId ?? '').isEmpty) errors['siteId'] = l10n.pleaseSelectSite;
    if (_selectedIds.isEmpty) {
      errors['assigneeIds'] = _isSupervisor ? l10n.pleaseSelectSiteSupervisor : l10n.selectEmployee;
    }
    final fromDate = _fromDate;
    final toDate = _toDate;
    if (fromDate.isEmpty) {
      errors['fromDate'] = l10n.fromDateRequired;
    } else if (fromDate.compareTo(_todayYmd) < 0) {
      errors['fromDate'] = l10n.cannotChangePastPeriod;
    } else if (_locked &&
        (fromDate.compareTo(_periodMinYmd) < 0 || (_periodMaxYmd != null && fromDate.compareTo(_periodMaxYmd!) > 0))) {
      errors['fromDate'] = l10n.periodMustBeWithinSchedule;
    }
    if (toDate.isEmpty) {
      errors['toDate'] = l10n.toDateRequired;
    } else if (fromDate.isNotEmpty && fromDate.compareTo(toDate) > 0) {
      errors['toDate'] = l10n.fromDateMustBeBeforeToDate;
    } else if (_locked && _periodMaxYmd != null && toDate.compareTo(_periodMaxYmd!) > 0) {
      errors['toDate'] = l10n.periodMustBeWithinSchedule;
    }
    if (_shiftPickMode == _ShiftPickMode.old) {
      if ((_selectedShiftId ?? '').isEmpty) errors['shiftId'] = l10n.selectShift;
    } else if (!_standardShiftThemes.contains(_shiftName.trim())) {
      errors['shiftName'] = l10n.selectShiftName;
    }
    if (!RegExp(r'^([01]\d|2[0-3]):([0-5]\d)$').hasMatch(_startTime)) {
      errors['startTime'] = l10n.selectStartTime;
    }
    if (!RegExp(r'^([01]\d|2[0-3]):([0-5]\d)$').hasMatch(_endTime)) {
      errors['endTime'] = l10n.selectEndTime;
    }
    if (errors['startTime'] == null && errors['endTime'] == null && _minutes(_startTime) == _minutes(_endTime)) {
      errors['endTime'] = l10n.fromAndToTimeCannotBeTheSame;
    }
    if (!_locked && _overlappingSchedules.length > 1 && (_schedulingId == null || _schedulingId!.isEmpty)) {
      errors['schedulingId'] = l10n.selectSchedule;
    }
    if (errors['startTime'] == null && fromDate == _todayYmd && _startTime.isNotEmpty) {
      final now = getTimezoneCurrentDate(_timezone);
      final parts = _startTime.split(':');
      final start = DateTime(now.year, now.month, now.day, int.parse(parts[0]), int.parse(parts[1]));
      final current = DateTime(now.year, now.month, now.day, now.hour, now.minute);
      if (current.isAfter(start)) errors['startTime'] = l10n.cannotChangeToPastTime;
    }
    setState(() => _errors = errors);
    return errors.isEmpty;
  }

  int _minutes(String value) {
    final parts = value.split(':');
    return int.parse(parts[0]) * 60 + int.parse(parts[1]);
  }

  Future<void> _submit() async {
    final l10n = context.localizations;
    if (_loadingSchedules || _loadingShifts || !_validate(l10n) || _submitting) return;
    setState(() => _submitting = true);
    try {
      await RepositoryProvider.of<CompanyRepository>(context).changeSchedulePeriod(
        assigneeIds: _selectedIds,
        schedulingId: _locked ? widget.args.schedulingId : _schedulingId,
        siteId: _siteId,
        assigneeUserType: _assigneeUserType,
        fromDate: _fromDate,
        toDate: _toDate,
        startTime: _startTime,
        endTime: _endTime,
        shiftName: _periodShiftName,
      );
      if (!mounted) return;
      showSuccessMessage(context: context, content: l10n.periodChangedSuccessfully);
      Navigator.of(context).pop(true);
    } catch (error) {
      if (!mounted) return;
      setState(() => _submitting = false);
      showErrorMessage(context: context, content: _apiMessage(error, l10n));
    }
  }

  String _apiMessage(Object error, AppLocalizations l10n) {
    final raw = error is InvalidResponseException ? (error.message ?? '') : '';
    return switch (raw) {
      'scheduling.Cannot_change_past_period' => l10n.cannotChangePastPeriod,
      'scheduling.Cannot_change_to_past_time' => l10n.cannotChangeToPastTime,
      'scheduling.Period_must_be_within_schedule' => l10n.periodMustBeWithinSchedule,
      'validation.start_must_be_less_than_end' => l10n.startMustBeBeforeEnd,
      'validation.start_time_and_end_time_cannot_be_same' => l10n.fromAndToTimeCannotBeTheSame,
      'scheduling.FromDate_must_be_less_than_ToDate' => l10n.fromDateMustBeBeforeToDate,
      'scheduling.No_schedule_to_change' => l10n.noScheduleToChange,
      'scheduling.Multiple_schedules_overlap_period' => l10n.multipleSchedulesOverlapPeriod,
      'scheduling.Period_change_failed' => l10n.periodChangeFailed,
      _ => raw.isNotEmpty ? raw : l10n.periodChangeFailed,
    };
  }

  @override
  Widget build(BuildContext context) {
    final l10n = context.localizations;
    final assigneeTypeLabel = _isSupervisor ? TaskAssigneeType.site.label : TaskAssigneeType.employee.label;
    final siteItems = _sites.map((site) => site.nameWithEmail).where((label) => label.isNotEmpty).toList();
    final maxHeight = MediaQuery.sizeOf(context).height * 0.9;

    return Dialog(
      insetPadding: const EdgeInsets.symmetric(horizontal: Spacing.normal, vertical: Spacing.large),
      backgroundColor: context.colorScheme.surface,
      shape: const RoundedRectangleBorder(borderRadius: ShapeBorderRadius.medium),
      child: ConstrainedBox(
        constraints: BoxConstraints(maxWidth: 560, maxHeight: maxHeight),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Padding(
              padding: const EdgeInsets.fromLTRB(Spacing.large, Spacing.xSmall, Spacing.xSmall, 0),
              child: Row(
                children: [
                  Expanded(child: Text(l10n.changePeriod, style: context.textTheme.titleLarge)),
                  IconButton(onPressed: () => Navigator.of(context).pop(), icon: const Icon(Icons.close)),
                ],
              ),
            ),
            Flexible(
              child: _loading
                  ? const Padding(
                      padding: EdgeInsets.all(Spacing.xxxLarge),
                      child: Center(child: CircularProgressIndicator()),
                    )
                  : SingleChildScrollView(
                      padding: const EdgeInsets.fromLTRB(Spacing.large, Spacing.small, Spacing.large, Spacing.medium),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.stretch,
                        children: [
                          if (_locked) ...[
                            Text(l10n.changePeriodWithinHint, style: context.textTheme.bodyMedium),
                            const Gap(Spacing.medium),
                          ],
                          InputFieldDecoration(
                            labelText: l10n.sitesManagement,
                            isRequired: true,
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                CustomDropDown<String>(
                                  key: ValueKey(siteItems.length),
                                  dropDownPadding: false,
                                  items: siteItems,
                                  value: siteItems.contains(_siteLabel) ? _siteLabel : null,
                                  hintText: l10n.selectSiteManagement,
                                  noDataText: l10n.noSiteAvailable,
                                  enableSearch: true,
                                  onChanged: (value) {
                                    final selected = _sites.firstWhereOrNull((site) => site.nameWithEmail == value);
                                    setState(() {
                                      _siteLabel = value?.toString();
                                      _siteId = selected?.id;
                                      _errors.remove('siteId');
                                      _clearShiftFields();
                                      _siteShifts = [];
                                    });
                                    _refreshOverlappingSchedules();
                                    _loadShifts();
                                  },
                                ),
                                _fieldError('siteId'),
                              ],
                            ),
                          ),
                          const Gap(Spacing.medium),
                          if (!_locked) ...[
                            InputFieldDecoration(
                              labelText: l10n.assigneeType,
                              isRequired: true,
                              child: CustomDropDown<String>(
                                dropDownPadding: false,
                                items: TaskAssigneeType.values.map((type) => type.label).toList(),
                                value: assigneeTypeLabel,
                                hintText: l10n.selectAssigneeType,
                                onChanged: (value) {
                                  final type = TaskAssigneeType.fromLabel(value?.toString() ?? '');
                                  if (type == null || type.userType == _assigneeUserType) return;
                                  setState(() {
                                    _assigneeUserType = type.userType;
                                    _selectedIds = [];
                                    _peopleController.clear();
                                    _errors.remove('assigneeIds');
                                  });
                                  _refreshOverlappingSchedules();
                                },
                              ),
                            ),
                            const Gap(Spacing.medium),
                          ],
                          InputFieldDecoration(
                            labelText: _isSupervisor ? l10n.siteSupervisor : l10n.employee,
                            isRequired: true,
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                CommonTextField(
                                  controller: _peopleController,
                                  readOnly: true,
                                  enabled: !_locked,
                                  hintText: _isSupervisor ? l10n.selectSiteSupervisor : l10n.selectEmployee,
                                  onTap: _locked ? null : _pickPeople,
                                ),
                                _fieldError('assigneeIds'),
                              ],
                            ),
                          ),
                          const Gap(Spacing.medium),
                          Row(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Expanded(
                                child: _pickerField(
                                  label: l10n.fromDate,
                                  controller: _fromDateController,
                                  hintText: 'DD/MM/YYYY',
                                  icon: Icons.calendar_month_outlined,
                                  errorKey: 'fromDate',
                                  onTap: () => _pickDate(isFrom: true),
                                ),
                              ),
                              const Gap(Spacing.medium),
                              Expanded(
                                child: _pickerField(
                                  label: l10n.toDate,
                                  controller: _toDateController,
                                  hintText: 'DD/MM/YYYY',
                                  icon: Icons.calendar_month_outlined,
                                  errorKey: 'toDate',
                                  onTap: () {
                                    if (_fromDate.isEmpty) {
                                      showErrorMessage(context: context, content: l10n.pleaseSelectFromDateFirst);
                                      return;
                                    }
                                    _pickDate(isFrom: false);
                                  },
                                ),
                              ),
                            ],
                          ),
                          if (!_locked && _loadingSchedules) ...[
                            const Gap(Spacing.medium),
                            const LinearProgressIndicator(),
                          ],
                          if (!_locked && _overlappingSchedules.length > 1) ...[
                            const Gap(Spacing.medium),
                            _schedulePicker(l10n),
                          ],
                          const Gap(Spacing.medium),
                          _shiftSection(l10n),
                        ],
                      ),
                    ),
            ),
            Padding(
              padding: const EdgeInsets.fromLTRB(Spacing.large, Spacing.small, Spacing.large, Spacing.large),
              child: ElevatedButton(
                style: ElevatedButtonPrimaryStyle(context),
                onPressed: _loading || _submitting || _loadingSchedules || _loadingShifts ? null : _submit,
                child: _submitting
                    ? SizedBox(
                        height: 20,
                        width: 20,
                        child: CircularProgressIndicator(strokeWidth: 2, color: context.colorScheme.onPrimary),
                      )
                    : Text(l10n.submit, style: TextStyle(color: context.colorScheme.onPrimary)),
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _shiftSection(AppLocalizations l10n) {
    final siteSelected = (_siteId ?? '').isNotEmpty;
    final addingNew = _shiftPickMode == _ShiftPickMode.addNew;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        InputFieldDecoration(
          labelText: l10n.shifting,
          isRequired: true,
          child: Row(
            children: [
              Expanded(child: _shiftModeTile(mode: _ShiftPickMode.old, label: l10n.oldShift, enabled: siteSelected)),
              const Gap(Spacing.medium),
              Expanded(
                child: _shiftModeTile(mode: _ShiftPickMode.addNew, label: l10n.addNewShift, enabled: siteSelected),
              ),
            ],
          ),
        ),
        const Gap(Spacing.medium),
        if (!addingNew)
          _existingShiftPicker(l10n, siteSelected)
        else ...[
          _themePicker(l10n, siteSelected),
          const Gap(Spacing.medium),
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Expanded(
                child: _pickerField(
                  label: l10n.startTime,
                  controller: _startTimeController,
                  hintText: l10n.selectStartTime,
                  icon: Icons.access_time_outlined,
                  errorKey: 'startTime',
                  onTap: () => _pickTime(isStart: true),
                ),
              ),
              const Gap(Spacing.medium),
              Expanded(
                child: _pickerField(
                  label: l10n.endTime,
                  controller: _endTimeController,
                  hintText: l10n.selectEndTime,
                  icon: Icons.access_time_outlined,
                  errorKey: 'endTime',
                  onTap: () => _pickTime(isStart: false),
                ),
              ),
            ],
          ),
        ],
      ],
    );
  }

  Widget _shiftModeTile({required _ShiftPickMode mode, required String label, required bool enabled}) {
    final selected = _shiftPickMode == mode;
    final scheme = context.colorScheme;
    return Opacity(
      opacity: enabled ? 1 : 0.6,
      child: Material(
        color: selected ? scheme.surfaceContainerHighest.withValues(alpha: 0.45) : scheme.surfaceContainer,
        shape: RoundedRectangleBorder(
          borderRadius: ShapeBorderRadius.medium,
          side: BorderSide(
            color: selected ? scheme.primary : scheme.onSurface.withValues(alpha: 0.35),
          ),
        ),
        child: InkWell(
          borderRadius: ShapeBorderRadius.medium,
          onTap: () => _applyShiftPickMode(mode),
          child: Padding(
            padding: const EdgeInsets.symmetric(horizontal: Spacing.small, vertical: Spacing.xMedium),
            child: Row(
              children: [
                Icon(
                  selected ? Icons.radio_button_checked : Icons.radio_button_off,
                  size: 20,
                  color: selected ? scheme.primary : scheme.onSurfaceVariant,
                ),
                const Gap(Spacing.small),
                Expanded(
                  child: Text(label, style: context.textTheme.titleSmall?.copyWith(fontWeight: FontWeight.w600)),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }

  Widget _existingShiftPicker(AppLocalizations l10n, bool siteSelected) {
    if (_loadingShifts) {
      return const SizedBox(height: 48, child: Center(child: CircularProgressIndicator()));
    }
    final options = _shiftOptions;
    final labels = options.map((item) => item.label).toList();
    final selected = options.firstWhereOrNull((item) => item.shift.id == _selectedShiftId);
    return InputFieldDecoration(
      labelText: l10n.selectShift,
      isRequired: true,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          CustomDropDown<String>(
            key: ValueKey('${_siteId ?? ''}|${labels.join('|')}'),
            dropDownPadding: false,
            items: labels,
            value: labels.contains(selected?.label) ? selected?.label : null,
            hintText: l10n.selectShift,
            noDataText: siteSelected ? l10n.noShiftsFound : l10n.pleaseSelectSiteFirst,
            enableSearch: true,
            canPick: siteSelected,
            onCannotPick: () => showErrorMessage(context: context, content: l10n.pleaseSelectSiteFirst),
            onChanged: (value) {
              final match = options.firstWhereOrNull((item) => item.label == value);
              if (match == null) return;
              _applyExistingShift(match.shift);
            },
          ),
          _fieldError('shiftId'),
          if ((_selectedShiftId ?? '').isNotEmpty) ...[
            _fieldError('startTime'),
            _fieldError('endTime'),
          ],
        ],
      ),
    );
  }

  Widget _themePicker(AppLocalizations l10n, bool siteSelected) {
    final themes = [
      (value: 'Morning', label: l10n.morning),
      (value: 'Afternoon', label: l10n.afternoon),
      (value: 'Evening', label: l10n.evening),
    ];
    final labels = themes.map((item) => item.label).toList();
    final selected = themes.firstWhereOrNull((item) => item.value == _shiftName);
    return InputFieldDecoration(
      labelText: l10n.shiftName,
      isRequired: true,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          CustomDropDown<String>(
            key: ValueKey('theme|${_siteId ?? ''}|$_shiftName'),
            dropDownPadding: false,
            items: labels,
            value: labels.contains(selected?.label) ? selected?.label : null,
            hintText: l10n.selectShiftName,
            canPick: siteSelected,
            onCannotPick: () => showErrorMessage(context: context, content: l10n.pleaseSelectSiteFirst),
            onChanged: (value) {
              final match = themes.firstWhereOrNull((item) => item.label == value);
              if (match == null) return;
              _applyShiftTheme(match.value);
            },
          ),
          _fieldError('shiftName'),
        ],
      ),
    );
  }

  Widget _schedulePicker(AppLocalizations l10n) {
    final labels = _overlappingSchedules.map((item) => item.label).toList();
    final selected = _overlappingSchedules.firstWhereOrNull((item) => item.id == _schedulingId);
    return InputFieldDecoration(
      labelText: l10n.selectSchedule,
      isRequired: true,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          CustomDropDown<String>(
            key: ValueKey(labels.join('|')),
            dropDownPadding: false,
            items: labels,
            value: selected?.label,
            hintText: l10n.selectSchedule,
            onChanged: (value) {
              final match = _overlappingSchedules.firstWhereOrNull((item) => item.label == value);
              setState(() {
                _schedulingId = match?.id;
                _errors.remove('schedulingId');
              });
            },
          ),
          _fieldError('schedulingId'),
          Padding(
            padding: const EdgeInsets.only(top: Spacing.xSmall),
            child: Text(
              l10n.multipleSchedulesSelectHint,
              style: context.textTheme.bodySmall?.copyWith(color: context.colorScheme.onSurfaceVariant),
            ),
          ),
        ],
      ),
    );
  }

  Widget _pickerField({
    required String label,
    required TextEditingController controller,
    required String hintText,
    required IconData icon,
    required String errorKey,
    required VoidCallback onTap,
  }) {
    return InputFieldDecoration(
      labelText: label,
      isRequired: true,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          CommonTextField(
            controller: controller,
            readOnly: true,
            hintText: hintText,
            suffixIcon: Icon(icon),
            onTap: onTap,
          ),
          _fieldError(errorKey),
        ],
      ),
    );
  }

  Widget _fieldError(String key) {
    final message = _errors[key];
    if (message == null || message.isEmpty) return const SizedBox.shrink();
    return Padding(
      padding: const EdgeInsets.only(top: Spacing.xSmall),
      child: Text(message, style: context.textTheme.bodySmall?.copyWith(color: context.colorScheme.error)),
    );
  }
}
