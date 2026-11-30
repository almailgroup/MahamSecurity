import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:go_router/go_router.dart';
import 'package:intl/intl.dart';
import 'package:security_saas/src/app/routes/routes.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/model/shifting_model.dart';
import 'package:security_saas/src/data/services/network/response/schedule_response.dart';
import 'package:security_saas/src/data/services/network/response/site_supervisor_response.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/presentation.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/assign_guard/add_schedule/logic/assign_guard_cubit.dart';
import 'package:security_saas/src/presentation/ui/profile/options/assign_guard/add_schedule/logic/assign_guard_state.dart';
import 'package:security_saas/src/utils/enum.dart';
import 'package:security_saas/src/utils/form_inputs/extra_field.dart';
import 'package:security_saas/src/utils/guard_selection.dart';

class AssignGuardForm extends StatefulWidget {
  final ScheduleResponseData args;

  const AssignGuardForm({super.key, required this.args});

  @override
  State<AssignGuardForm> createState() => _AssignGuardFormState();
}

class _AssignGuardFormState extends State<AssignGuardForm> {
  late final TextEditingController _fromDateController;
  late final TextEditingController _toDateController;
  late final TextEditingController _instructionController;
  late final TextEditingController _guardController;

  late final FocusNode _siteFocusNode;
  late final FocusNode _shiftFocusNode;
  late final FocusNode _guardFocusNode;
  late final FocusNode _fromDateFocusNode;
  late final FocusNode _toDateFocusNode;
  late final FocusNode _instructionFocusNode;

  @override
  void dispose() {
    _fromDateController.dispose();
    _toDateController.dispose();
    _instructionController.dispose();
    _guardController.dispose();

    _siteFocusNode.dispose();
    _shiftFocusNode.dispose();
    _guardFocusNode.dispose();
    _fromDateFocusNode.dispose();
    _toDateFocusNode.dispose();
    _instructionFocusNode.dispose();
    super.dispose();
  }

  @override
  void initState() {
    final cubit = context.read<AssignGuardCubit>();
    final state = cubit.state;
    final args = widget.args;
    final isEdit = args.moduleType == FormActionType.edit.value;

    if (isEdit) {
      _setEditData(cubit, args);
    } else {
      cubit.initializeAssigneeType();
      final timezone = RepositoryProvider.of<CommonRepository>(context).getCompanyTimeZone();
      final today = getTimezoneCurrentDate(timezone);
      cubit.onFromDateChanged(DateFormat('yyyy-MM-dd').format(DateTime(today.year, today.month, today.day)));
    }
    String instructionString = (args.instructions ?? []).map((e) => e.title).toList().join(', ');

    _fromDateController = TextEditingController(
      text: isEdit
          ? args.fromDate != null
                ? DateFormat('yyyy-MM-dd').format(args.fromDate!)
                : ''
          : cubit.state.fromDate.value,
    );
    _toDateController = TextEditingController(
      text: isEdit
          ? args.toDate != null
                ? DateFormat('yyyy-MM-dd').format(args.toDate!)
                : ''
          : state.toDate.value,
    );
    _instructionController = TextEditingController(text: isEdit ? instructionString : state.instruction.value);

    _guardController = TextEditingController(text: isEdit ? args.guard?.name ?? '' : state.guard.value);

    _siteFocusNode = FocusNode();
    _shiftFocusNode = FocusNode();
    _guardFocusNode = FocusNode();
    _fromDateFocusNode = FocusNode();
    _toDateFocusNode = FocusNode();
    _instructionFocusNode = FocusNode();

    super.initState();
  }

  bool _isAssigneeLocked(bool isEdit, String timezone) {
    if (!isEdit) return false;
    final from = widget.args.fromDate;
    if (from == null) return false;
    final today = getTimezoneCurrentDate(timezone);
    final fromDay = DateTime(from.year, from.month, from.day);
    final todayDay = DateTime(today.year, today.month, today.day);
    return !fromDay.isAfter(todayDay);
  }

  String _supervisorLabel(SiteSupervisorListItem item) {
    final name = item.name?.trim() ?? '';
    final email = item.email?.trim() ?? '';
    if (name.isNotEmpty && email.isNotEmpty) return '$name ($email)';
    if (name.isNotEmpty) return name;
    return email;
  }

  void _setEditData(AssignGuardCubit cubit, ScheduleResponseData args) {
    final assigneeType = args.assigneeUserType == UserType.siteSupervisor.value
        ? TaskAssigneeType.site
        : TaskAssigneeType.employee;
    cubit.setData(
      site: args.site?.name ?? '',
      shift: args.shift?.id ?? args.shiftId ?? '',
      guard: args.guard?.name ?? '',
      assigneeType: assigneeType.label,
      instructionList: args.instructions ?? [],
      toDate: args.toDate != null ? DateFormat('yyyy-MM-dd').format(args.toDate!) : '',
      fromDate: args.fromDate != null ? DateFormat('yyyy-MM-dd').format(args.fromDate!) : '',
    );
  }

  @override
  Widget build(BuildContext context) {
    final localizations = context.localizations;
    final isEdit = widget.args.moduleType == FormActionType.edit.value;
    final commonRepository = RepositoryProvider.of<CommonRepository>(context);
    final timezone = commonRepository.getCompanyTimeZone();
    final assigneeLocked = _isAssigneeLocked(isEdit, timezone);
    return AutofillGroup(
      child: Column(
        spacing: Spacing.medium,
        children: [
          InputFieldDecoration(
            labelText: localizations.assigneeType,
            child: BlocSelector<AssignGuardCubit, AssignGuardState, ExtraInput>(
              selector: (state) => state.assigneeType,
              builder: (context, assigneeType) {
                return CustomDropDown(
                  items: TaskAssigneeType.values.map((type) => type.label).toList(),
                  dropDownPadding: false,
                  value: assigneeType.value,
                  isReadOnly: assigneeLocked,
                  hintText: localizations.selectAssigneeType,
                  onChanged: assigneeLocked
                      ? null
                      : (value) async {
                          if (value == null || value == assigneeType.value) return;
                          _guardController.clear();
                          _instructionController.clear();
                          await context.read<AssignGuardCubit>().onAssigneeTypeChanged(value.toString());
                          _guardFocusNode.requestFocus();
                        },
                );
              },
            ),
          ),
          BlocSelector<
            AssignGuardCubit,
            AssignGuardState,
            ({
              ExtraInput guard,
              List<GuardResponseData> guardList,
              bool isSiteSupervisor,
              List<String> supervisorLabels,
            })
          >(
            selector: (state) => (
              guard: state.guard,
              guardList: state.guardList,
              isSiteSupervisor: state.isSiteSupervisorAssignee,
              supervisorLabels: state.siteSupervisorList
                  .map(_supervisorLabel)
                  .where((label) => label.isNotEmpty)
                  .toList(),
            ),
            builder: (context, value) {
              final guard = value.guard;
              if (_guardController.text != guard.value) {
                _guardController.text = guard.value;
              }
              final isSiteSupervisor = value.isSiteSupervisor;
              final items = isSiteSupervisor
                  ? value.supervisorLabels
                  : guardPickerItems(
                      value.guardList,
                      includeId:
                          context.read<AssignGuardCubit>().state.args?.assigneeId ??
                          context.read<AssignGuardCubit>().state.args?.guard?.id,
                    );
              return InputFieldDecoration(
                labelText: isSiteSupervisor ? localizations.siteSupervisor : localizations.employee,
                child: CommonTextField(
                  controller: _guardController,
                  focusNode: _guardFocusNode,
                  readOnly: true,
                  hintText: isSiteSupervisor ? localizations.selectSiteSupervisor : localizations.selectEmployee,
                  onTap: assigneeLocked
                      ? null
                      : () async {
                          context
                              .push(
                                '${context.currentPath}/common-list',
                                extra: CommonListArgs(
                                  data: items,
                                  title: isSiteSupervisor
                                      ? localizations.siteSupervisor
                                      : localizations.employeeListTitle,
                                  selectedItem: guard.value,
                                ),
                              )
                              .then((value) {
                                if (value != null) {
                                  if (context.mounted) {
                                    context.read<AssignGuardCubit>().onGuardChanged(value.toString());
                                    _guardController.text = value.toString();
                                  }
                                  _siteFocusNode.requestFocus();
                                }
                              });
                        },
                  textInputAction: TextInputAction.next,
                  onChanged: assigneeLocked ? null : (value) => context.read<AssignGuardCubit>().onGuardChanged(value),
                ),
              );
            },
          ),

          InputFieldDecoration(
            labelText: localizations.site,
            child: BlocSelector<AssignGuardCubit, AssignGuardState, ({ExtraInput site, List<SiteData> siteList})>(
              selector: (state) => (site: state.site, siteList: state.siteList),
              builder: (context, value) {
                final site = value.site;
                List<SiteData> siteList = value.siteList;
                final siteListItems = siteList
                    .where((e) => e.isActive == ActiveStatus.active.value)
                    .map((e) => e.nameWithEmail)
                    .toList();

                return CustomDropDown(
                  key: ValueKey(siteListItems),
                  dropDownPadding: false,
                  items: siteListItems,
                  focus: _siteFocusNode,
                  value: site.value,
                  noDataText: localizations.noSiteAvailable,
                  onChanged: (value) {
                    _shiftFocusNode.requestFocus();
                    final selectedSite = siteList.firstWhere(
                      (siteData) => (siteData.nameWithEmail == value && siteData.isActive == ActiveStatus.active.value),
                    );
                    final siteId = selectedSite.id;
                    context.read<AssignGuardCubit>().onSiteChanged(value ?? '', siteId);
                  },
                  hintText: localizations.selectSite,
                );
              },
            ),
          ),
          InputFieldDecoration(
            labelText: localizations.shift,
            child:
                BlocSelector<
                  AssignGuardCubit,
                  AssignGuardState,
                  ({ExtraInput shift, List<ShiftingModel> shiftList, ExtraInput site})
                >(
                  selector: (state) => (shift: state.shift, shiftList: state.shiftList, site: state.site),
                  builder: (context, value) {
                    final shift = value.shift;
                    final site = value.site;
                    final activeShifts = value.shiftList
                        .where((e) => e.isActive == ActiveStatus.active.value && e.id.isNotEmpty)
                        .toList();
                    final shiftIds = activeShifts.map((e) => e.id).toList();
                    return CustomDropDown(
                      key: ValueKey(shiftIds),
                      items: shiftIds,
                      dropDownPadding: false,
                      noDataText: site.value.isEmpty
                          ? localizations.pleaseSelectSite
                          : localizations.noShiftAvailableForThisSite,
                      focus: _shiftFocusNode,
                      value: shift.value,
                      onChanged: (value) {
                        _fromDateFocusNode.requestFocus();
                        context.read<AssignGuardCubit>().onShiftChanged(value ?? '');
                      },
                      hintText: localizations.selectShift,
                      itemModel: (e) {
                        final shift = activeShifts.firstWhereOrNull((element) => element.id == e);
                        if (shift == null) return '';
                        return _scheduleShiftLabel(shift);
                      },
                    );
                  },
                ),
          ),

          InputFieldDecoration(
            labelText: localizations.instruction,
            child:
                BlocSelector<
                  AssignGuardCubit,
                  AssignGuardState,
                  ({List<InstructionResponse> instructionList, ExtraInput site, ExtraInput instruction})
                >(
                  selector: (state) =>
                      (instructionList: state.instructionList, site: state.site, instruction: state.instruction),
                  builder: (context, value) {
                    final site = value.site;
                    final instructionList = value.instructionList;
                    if (value.instruction.value.isEmpty && _instructionController.text.isNotEmpty) {
                      _instructionController.text = '';
                    }
                    final items = instructionList.map((e) => e.title ?? '').toList();
                    return CommonTextField(
                      controller: _instructionController,
                      focusNode: _instructionFocusNode,
                      readOnly: true,
                      maxLines: 5,
                      hintText: localizations.pleaseSelectInstruction,
                      onTap: () async {
                        if (site.value.isEmpty) {
                          showErrorMessage(context: context, content: localizations.pleaseSelectSiteFirst);
                          return;
                        }
                        context
                            .push(
                              '${context.currentPath}/common-list',
                              extra: CommonListArgs(
                                data: items,
                                title: localizations.instructionList,
                                multipleSelectedItems: [],
                                isMultiSelect: true,
                              ),
                            )
                            .then((value) {
                              if (value != null && value is List<String>) {
                                if (context.mounted) {
                                  context.read<AssignGuardCubit>().onInstructionListChanged(value, instructionList);
                                }
                                _instructionController.text = value.join(', ');
                              }
                            });
                      },
                      textInputAction: TextInputAction.next,
                      onChanged: (value) => context.read<AssignGuardCubit>().onInstructionChanged(value),
                    );
                  },
                ),
          ),

          InputFieldDecoration(
            labelText: localizations.from,
            child: BlocSelector<AssignGuardCubit, AssignGuardState, ExtraInput>(
              selector: (state) => state.fromDate,
              builder: (context, dateOfBirth) {
                return CommonTextField(
                  controller: _fromDateController,
                  focusNode: _fromDateFocusNode,
                  hintText: localizations.selectFromDate,
                  readOnly: true,
                  suffixIcon: const Icon(Icons.calendar_month),
                  onTap: () async {
                    final fromDateText = _fromDateController.text;
                    if (!fromDateText.isNullOrEmpty && isEdit) {
                      final startDate = DateTime.parse(fromDateText);
                      if (startDate.isBefore(getTimezoneCurrentDate(timezone))) {
                        return showErrorMessage(
                          context: context,
                          content: localizations.dateNotChangeText(localizations.schedule.toLowerCase()),
                        );
                      }
                    }
                    await pickDate(
                      context: context,
                      controller: _fromDateController,
                      minSelectableDate: getTimezoneCurrentDate(timezone),
                      onChanged: (date) {
                        final cubit = context.read<AssignGuardCubit>();
                        final toDateText = _toDateController.text;
                        if (toDateText.isNotEmpty) {
                          try {
                            final from = DateFormat('yyyy-MM-dd').parse(date);
                            final to = DateFormat('yyyy-MM-dd').parse(toDateText);
                            if (from.isAfter(to)) {
                              _toDateController.clear();
                            }
                          } catch (_) {}
                        }
                        cubit.onFromDateChanged(date);
                        _toDateFocusNode.requestFocus();
                      },
                    );
                  },
                );
              },
            ),
          ),
          InputFieldDecoration(
            labelText: localizations.toDate,
            child: BlocSelector<AssignGuardCubit, AssignGuardState, ExtraInput>(
              selector: (state) => state.toDate,
              builder: (context, toDate) {
                return CommonTextField(
                  controller: _toDateController,
                  focusNode: _toDateFocusNode,
                  hintText: localizations.selectToDate,
                  readOnly: true,
                  suffixIcon: const Icon(Icons.calendar_month),
                  onTap: () async {
                    final fromDateText = _fromDateController.text;
                    DateTime? fromDate;
                    if (fromDateText.isNotEmpty) {
                      try {
                        fromDate = DateTime.parse(fromDateText);
                      } catch (_) {}
                    }
                    if (_fromDateController.text.isEmpty) {
                      showErrorMessage(context: context, content: localizations.pleaseSelectFromDateFirst);
                      return;
                    }
                    await pickDate(
                      context: context,
                      controller: _toDateController,
                      minSelectableDate: fromDate ?? getTimezoneCurrentDate(timezone),
                      onChanged: (date) {
                        context.read<AssignGuardCubit>().onToDateChanged(date);
                      },
                    );
                  },
                );
              },
            ),
          ),
        ],
      ),
    );
  }

  Future<void> pickDate({
    required BuildContext context,
    required TextEditingController controller,
    required void Function(String formattedDate) onChanged,
    DateTime? minSelectableDate,
    DateTime? maxSelectableDate,
  }) async {
    final timezone = RepositoryProvider.of<CommonRepository>(context).getCompanyTimeZone();
    final today = getTimezoneCurrentDate(timezone);

    final defaultLastDate = DateTime(2100, 1, 1);

    final firstDate = minSelectableDate ?? today;
    final lastDate = maxSelectableDate ?? defaultLastDate;

    DateTime initialDate;
    if (controller.text.isNotEmpty) {
      try {
        initialDate = DateFormat('yyyy-MM-dd').parse(controller.text);
      } catch (_) {
        initialDate = today;
      }
    } else {
      initialDate = firstDate;
    }

    if (initialDate.isBefore(firstDate)) {
      initialDate = firstDate;
    } else if (initialDate.isAfter(lastDate)) {
      initialDate = lastDate;
    }

    final DateTime? dateTime = await showDatePicker(
      context: context,
      initialDate: initialDate,
      firstDate: firstDate,
      lastDate: lastDate,
      initialEntryMode: DatePickerEntryMode.calendarOnly,
    );

    if (dateTime != null) {
      final formattedDate = dateTime.dateFormat('yyyy-MM-dd');
      controller.text = formattedDate;

      if (context.mounted) {
        onChanged(formattedDate);
      }
    }
  }
}

String _formatShiftClock(String? time) {
  final raw = time?.trim() ?? '';
  if (raw.isEmpty) return '';
  try {
    return DateFormat('hh:mm a').format(DateFormat('HH:mm').parse(raw));
  } catch (_) {
    return raw;
  }
}

String _scheduleShiftLabel(ShiftingModel shift) {
  final start = _formatShiftClock(shift.startTime);
  final end = _formatShiftClock(shift.endTime);
  final name = shift.shiftName ?? '';
  if (start.isEmpty && end.isEmpty) return name;
  return '$name ($start - $end)';
}
