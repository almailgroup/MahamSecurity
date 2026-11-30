import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:go_router/go_router.dart';
import 'package:intl/intl.dart';
import 'package:security_saas/src/app/routes/routes.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/services/network/response/schedule_response.dart';
import 'package:security_saas/src/data/services/network/response/task_response_data.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/presentation.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/edit_profile/widgets/widgets.dart';
import 'package:security_saas/src/presentation/ui/profile/options/task/add_task/logic/add_task_cubit.dart';
import 'package:security_saas/src/presentation/ui/profile/options/task/add_task/logic/add_task_state.dart';
import 'package:security_saas/src/presentation/ui/profile/widgets/profile_widgets.dart';
import 'package:security_saas/src/utils/enum.dart';
import 'package:security_saas/src/utils/form_inputs/extra_field.dart';
import 'package:security_saas/src/utils/guard_selection.dart';

class AddTaskForm extends StatefulWidget {
  final TaskResponseData args;

  const AddTaskForm({super.key, required this.args});

  @override
  State<AddTaskForm> createState() => _AddTaskFormState();
}

class _AddTaskFormState extends State<AddTaskForm> {
  static const _maxFiles = 5;

  late final TextEditingController _titleController;
  late final TextEditingController _fromDateController;
  late final TextEditingController _toDateController;
  late final TextEditingController _descriptionController;
  late final TextEditingController _documentController;
  late final TextEditingController _assigneeController;
  late final TextEditingController _scheduleController;

  late final FocusNode _titleFocusNode;
  late final FocusNode _assigneeFocusNode;
  late final FocusNode _taskTypeFocusNode;
  late final FocusNode _assigneeTypeFocusNode;
  late final FocusNode _scheduleFocusNode;
  late final FocusNode _fromDateFocusNode;
  late final FocusNode _toDateFocusNode;
  late final FocusNode _priorityFocusNode;
  late final FocusNode _descriptionFocusNode;
  late final FocusNode _documentFocusNode;

  @override
  void dispose() {
    _titleController.dispose();
    _fromDateController.dispose();
    _toDateController.dispose();
    _descriptionController.dispose();
    _assigneeController.dispose();
    _scheduleController.dispose();
    _documentController.dispose();

    _titleFocusNode.dispose();
    _taskTypeFocusNode.dispose();
    _assigneeTypeFocusNode.dispose();
    _assigneeFocusNode.dispose();
    _scheduleFocusNode.dispose();
    _fromDateFocusNode.dispose();
    _toDateFocusNode.dispose();
    _priorityFocusNode.dispose();
    _descriptionFocusNode.dispose();
    _documentFocusNode.dispose();
    super.dispose();
  }

  @override
  void initState() {
    final cubit = context.read<AddTaskCubit>();
    final state = cubit.state;
    final args = widget.args;
    final isEdit = args.moduleType == FormActionType.edit.value;
    final isExtraTask = args.id != null && args.moduleType == FormActionType.add.value;
    final lockAssigneeType = AddTaskCubit.locksAssigneeType(args);

    final commonRepository = RepositoryProvider.of<CommonRepository>(context);
    final timezone = commonRepository.getCompanyTimeZone();

    if (isEdit) {
      _setEditData(cubit, args, timezone);
      WidgetsBinding.instance.addPostFrameCallback((_) {
        cubit.initializeEditMode();
      });
    } else if (isExtraTask) {
      _setExtraTaskData(cubit, args);
      WidgetsBinding.instance.addPostFrameCallback((_) {
        cubit.initializeEditMode();
      });
    } else if (lockAssigneeType || _isSiteSupervisor) {
      WidgetsBinding.instance.addPostFrameCallback((_) {
        if (!mounted) return;
        cubit.onAssigneeTypeChanged(
          _isSiteSupervisor ? TaskAssigneeType.employee.label : args.resolvedAssigneeType.label,
        );
      });
    }

    _titleController = TextEditingController(text: isEdit ? args.title ?? '' : state.title.value);
    _documentController = TextEditingController();
    _fromDateController = TextEditingController(
      text: isEdit ? (args.startDate ?? DateTime.now()).convertUtcToZone(timezone) : state.fromDate.value,
    );
    _toDateController = TextEditingController(
      text: isEdit ? (args.endDate ?? DateTime.now()).convertUtcToZone(timezone) : state.toDate.value,
    );
    _descriptionController = TextEditingController(text: isEdit ? args.description ?? '' : state.description.value);
    _assigneeController = TextEditingController(
      text: (isEdit || isExtraTask) ? args.resolvedAssigneeName : state.assignee.value,
    );
    _scheduleController = TextEditingController(text: state.schedule.value);

    _titleFocusNode = FocusNode();
    _taskTypeFocusNode = FocusNode();
    _assigneeTypeFocusNode = FocusNode();
    _assigneeFocusNode = FocusNode();
    _scheduleFocusNode = FocusNode();
    _fromDateFocusNode = FocusNode();
    _toDateFocusNode = FocusNode();
    _priorityFocusNode = FocusNode();
    _descriptionFocusNode = FocusNode();
    _documentFocusNode = FocusNode();

    super.initState();
  }

  void _setEditData(AddTaskCubit cubit, TaskResponseData args, String timezone) {
    final assigneeType = args.resolvedAssigneeType;
    cubit.setData(
      title: args.title ?? '',
      assignee: args.resolvedAssigneeName,
      assigneeType: assigneeType.label,
      schedule: '',
      startDate: args.startDate?.convertUtcToZone(timezone) ?? '',
      endDate: args.endDate?.convertUtcToZone(timezone) ?? '',
      type: args.type?.getLocalizedValue() ?? '',
      priority: args.priority?.label ?? TaskPriority.medium.label,
      description: args.description ?? '',
      selectImageList: args.taskDocument?.map((e) => e.fileUrl).toList() ?? [],
      taskDocuments: args.taskDocument ?? [],
    );
  }

  void _setExtraTaskData(AddTaskCubit cubit, TaskResponseData args) {
    final assigneeType = args.resolvedAssigneeType;
    cubit.setData(
      title: '',
      assignee: args.resolvedAssigneeName,
      assigneeType: assigneeType.label,
      schedule: '',
      startDate: '',
      endDate: '',
      type: '',
      priority: TaskPriority.medium.label,
      description: '',
      selectImageList: [],
      taskDocuments: [],
    );
  }

  List<String> get _taskTypeItems =>
      [TaskType.daily, TaskType.weekly, TaskType.oneTime].map((e) => e.getLocalizedValue()).toList();

  List<String> get _assigneeTypeItems => TaskAssigneeType.values.map((e) => e.label).toList();

  bool get _isSiteSupervisor =>
      context.read<UserProfileBloc>().state.data?.userType == UserType.siteSupervisor.value;

  List<String> get _priorityItems => TaskPriority.values.map((e) => e.label).toList();

  Widget _buildEndDateField({
    required BuildContext context,
    required AppLocalizations localizations,
    required AddTaskState state,
    required String timezone,
  }) {
    final endDateError = state.effectiveToDate.getErrorMessage(context);
    final rangeError = state.isEndDateBeforeStartDate ? 'End date must be on or after start date' : null;

    return InputFieldDecoration(
      labelText: localizations.endDate,
      child: CommonTextField(
        controller: _toDateController,
        focusNode: _toDateFocusNode,
        hintText: localizations.selectToDate,
        readOnly: true,
        errorText: rangeError ?? endDateError,
        suffixIcon: Icon(Icons.calendar_month, color: context.colorScheme.onSurface),
        onTap: () async {
          if (_fromDateController.text.isEmpty) {
            showErrorMessage(context: context, content: localizations.pleaseSelectStartDateFirst);
            return;
          }
          DateTime? fromDate;
          try {
            fromDate = DateFormat('yyyy-MM-dd').parse(_fromDateController.text);
          } catch (_) {}
          await pickDate(
            context: context,
            controller: _toDateController,
            minSelectableDate: fromDate ?? getTimezoneCurrentDate(timezone),
            onChanged: (date) => context.read<AddTaskCubit>().onToDateChanged(date),
          );
        },
      ),
    );
  }

  Widget _buildStartDateField({
    required BuildContext context,
    required AppLocalizations localizations,
    required AddTaskState state,
    required bool isEdit,
    required String timezone,
  }) {
    return InputFieldDecoration(
      labelText: localizations.startDate,
      child: CommonTextField(
        controller: _fromDateController,
        focusNode: _fromDateFocusNode,
        hintText: localizations.selectFromDate,
        readOnly: true,
        errorText: state.fromDate.getErrorMessage(context),
        suffixIcon: Icon(Icons.calendar_month, color: context.colorScheme.onSurface),
        onTap: () async {
          final fromDateText = _fromDateController.text;
          if (!fromDateText.isNullOrEmpty && isEdit) {
            final startDate = DateFormat('yyyy-MM-dd').parse(fromDateText);
            if (startDate.isBefore(getTimezoneCurrentDate(timezone))) {
              return showErrorMessage(
                context: context,
                content: localizations.dateNotChangeText(localizations.task.toLowerCase()),
              );
            }
          }
          await pickDate(
            context: context,
            controller: _fromDateController,
            minSelectableDate: getTimezoneCurrentDate(timezone),
            onChanged: (date) {
              final cubit = context.read<AddTaskCubit>();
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
              if (state.showEndDate) {
                _toDateFocusNode.requestFocus();
              } else {
                _priorityFocusNode.requestFocus();
              }
            },
          );
        },
      ),
    );
  }

  Widget _buildAssigneeField({
    required BuildContext context,
    required AppLocalizations localizations,
    required AddTaskState state,
    required bool isEdit,
  }) {
    final isEmployee = state.isEmployeeAssignee;
    final label = isEmployee ? localizations.employee : localizations.siteSupervisor;
    final isLoading = isEmployee ? state.isGuardListLoading : state.isSiteListLoading;
    if (isEmployee && _assigneeController.text != state.assignee.value) {
      _assigneeController.text = state.assignee.value;
    }
    final items = isEmployee
        ? guardPickerItems(state.guardList, includeId: state.args?.guardId ?? state.args?.guard?.id)
        : state.siteList.map(siteSupervisorPickerLabel).where((e) => e.isNotEmpty).toList();

    final hasAssigneeValue = _assigneeController.text.isNotEmpty || state.assignee.value.isNotEmpty;
    final showAssigneeField = isLoading || items.isNotEmpty || (isEdit && hasAssigneeValue);

    return InputFieldDecoration(
      labelText: label,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        spacing: Spacing.xSmall,
        children: [
          if (isLoading)
            const Padding(
              padding: EdgeInsets.symmetric(vertical: Spacing.small),
              child: Center(child: CircularProgressIndicator()),
            )
          else if (!showAssigneeField)
            Text(
              isEmployee ? localizations.noEmployeesFound : localizations.noSiteSupervisorListFound,
              style: context.textTheme.bodySmall?.copyWith(color: context.colorScheme.error),
            )
          else
            CommonTextField(
              controller: _assigneeController,
              focusNode: _assigneeFocusNode,
              readOnly: true,
              hintText: isEmployee ? localizations.selectEmployee : localizations.siteSupervisor,
              onTap: isEdit
                  ? () {}
                  : () async {
                      context
                          .push(
                            '${context.currentPath}/common-list',
                            extra: CommonListArgs(
                              data: items,
                              title: isEmployee ? localizations.employeeListTitle : localizations.siteSupervisorList,
                              selectedItem: state.assignee.value,
                            ),
                          )
                          .then((value) async {
                            if (value != null && context.mounted) {
                              final selected = value.toString();
                              _assigneeController.text = selected;
                              _scheduleController.clear();
                              await context.read<AddTaskCubit>().onAssigneeChanged(selected);
                              if (context.mounted) {
                                _scheduleFocusNode.requestFocus();
                              }
                            }
                          });
                    },
              textInputAction: TextInputAction.next,
            ),
        ],
      ),
    );
  }

  Widget _buildScheduleField({
    required BuildContext context,
    required AppLocalizations localizations,
    required AddTaskState state,
    required bool isEdit,
  }) {
    final cubit = context.read<AddTaskCubit>();

    return InputFieldDecoration(
      labelText: localizations.schedule,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        spacing: Spacing.xSmall,
        children: [
          if (state.isScheduleListLoading)
            const Padding(
              padding: EdgeInsets.symmetric(vertical: Spacing.small),
              child: Center(child: CircularProgressIndicator()),
            )
          else if (state.scheduleList.isEmpty)
            Text(
              localizations.noScheduleListFound,
              style: context.textTheme.bodySmall?.copyWith(color: context.colorScheme.error),
            )
          else ...[
            CustomDropDown<ActiveScheduleResponse>(
              key: ValueKey(state.scheduleList),
              items: state.scheduleList,
              focus: _scheduleFocusNode,
              dropDownPadding: false,
              value: state.selectedSchedule,
              isReadOnly: isEdit,
              itemModel: (schedule) => schedule?.label ?? '-',
              onChanged: (value) {
                if (value == null) return;
                cubit.onScheduleSelected(value);
                _fromDateFocusNode.requestFocus();
              },
              hintText: localizations.schedule,
            ),
            if (state.selectedSchedule != null && state.selectedScheduleId.isEmpty)
              Text(
                'Please select a schedule',
                style: context.textTheme.bodySmall?.copyWith(color: context.colorScheme.error),
              ),
          ],
        ],
      ),
    );
  }

  Widget _buildRepeatOnField({
    required BuildContext context,
    required AppLocalizations localizations,
    required AddTaskState state,
  }) {
    const dayLabels = [
      (0, 'Sunday'),
      (1, 'Monday'),
      (2, 'Tuesday'),
      (3, 'Wednesday'),
      (4, 'Thursday'),
      (5, 'Friday'),
      (6, 'Saturday'),
    ];
    final allSelected = state.daysOfWeek.length == 7;

    return InputFieldDecoration(
      labelText: localizations.repeatOn,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        spacing: Spacing.xSmall,
        children: [
          CheckboxListTile(
            contentPadding: EdgeInsets.zero,
            dense: true,
            controlAffinity: ListTileControlAffinity.leading,
            title: Text(localizations.selectAll),
            value: allSelected,
            onChanged: (value) => context.read<AddTaskCubit>().toggleSelectAllDays(value ?? false),
          ),
          ...dayLabels.map((day) {
            return CheckboxListTile(
              contentPadding: EdgeInsets.zero,
              dense: true,
              controlAffinity: ListTileControlAffinity.leading,
              title: Text(_localizedDayLabel(localizations, day.$2)),
              value: state.daysOfWeek.contains(day.$1),
              onChanged: (_) => context.read<AddTaskCubit>().toggleDayOfWeek(day.$1),
            );
          }),
          if (state.daysOfWeek.isEmpty)
            Text(
              'Select at least one day',
              style: context.textTheme.bodySmall?.copyWith(color: context.colorScheme.error),
            ),
        ],
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final localizations = context.localizations;
    final isEdit = widget.args.moduleType == FormActionType.edit.value;
    final isExtraTask = widget.args.id != null && widget.args.moduleType == FormActionType.add.value;
    final lockAssigneeType = AddTaskCubit.locksAssigneeType(widget.args);
    final commonRepository = RepositoryProvider.of<CommonRepository>(context);
    final timezone = commonRepository.getCompanyTimeZone();

    return AutofillGroup(
      child: BlocBuilder<AddTaskCubit, AddTaskState>(
        builder: (context, state) {
          return Column(
            spacing: Spacing.medium,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              /// Type
              InputFieldDecoration(
                labelText: localizations.taskType,
                child: BlocSelector<AddTaskCubit, AddTaskState, ExtraInput>(
                  selector: (state) => state.taskType,
                  builder: (context, taskType) {
                    return CustomDropDown(
                      items: _taskTypeItems,
                      focus: _taskTypeFocusNode,
                      dropDownPadding: false,
                      value: taskType.value.isEmpty ? null : taskType.value,
                      isReadOnly: isEdit,
                      onChanged: (value) {
                        context.read<AddTaskCubit>().onTaskTypeChanged(value ?? '');
                        _titleFocusNode.requestFocus();
                      },
                      hintText: localizations.pleaseSelectTaskType,
                    );
                  },
                ),
              ),

              /// Title
              InputFieldDecoration(
                labelText: localizations.title,
                child: BlocSelector<AddTaskCubit, AddTaskState, ExtraInput>(
                  selector: (state) => state.title,
                  builder: (context, userName) {
                    return CommonTextField(
                      controller: _titleController,
                      focusNode: _titleFocusNode,
                      hintText: localizations.taskTitleDesc,
                      textInputAction: TextInputAction.next,
                      onChanged: (value) => context.read<AddTaskCubit>().onTitleChanged(value),
                      onEditingComplete: () =>
                          (_isSiteSupervisor ? _assigneeFocusNode : _assigneeTypeFocusNode).requestFocus(),
                      errorText: userName.getErrorMessage(context),
                    );
                  },
                ),
              ),

              if (!_isSiteSupervisor)
                /// Assignee Type
                InputFieldDecoration(
                  labelText: localizations.assigneeType,
                  child: BlocSelector<AddTaskCubit, AddTaskState, ExtraInput>(
                    selector: (state) => state.assigneeType,
                    builder: (context, assigneeType) {
                      return CustomDropDown(
                        items: _assigneeTypeItems,
                        focus: _assigneeTypeFocusNode,
                        dropDownPadding: false,
                        value: assigneeType.value.isEmpty ? null : assigneeType.value,
                        isReadOnly: isEdit || isExtraTask || lockAssigneeType,
                        onChanged: (isEdit || isExtraTask || lockAssigneeType)
                            ? null
                            : (value) async {
                                if (value == null) return;
                                _assigneeController.clear();
                                _scheduleController.clear();
                                await context.read<AddTaskCubit>().onAssigneeTypeChanged(value.toString());
                                _assigneeFocusNode.requestFocus();
                              },
                        hintText: localizations.selectAssigneeType,
                      );
                    },
                  ),
                ),

              if (state.assigneeType.value.isNotEmpty)
                _buildAssigneeField(
                  context: context,
                  localizations: localizations,
                  state: state,
                  isEdit: isEdit || isExtraTask,
                ),

              if (state.showSchedule)
                _buildScheduleField(
                  context: context,
                  localizations: localizations,
                  state: state,
                  isEdit: isEdit,
                ),

              _buildStartDateField(
                context: context,
                localizations: localizations,
                state: state,
                isEdit: isEdit,
                timezone: timezone,
              ),

              if (state.showEndDate)
                _buildEndDateField(
                  context: context,
                  localizations: localizations,
                  state: state,
                  timezone: timezone,
                ),

              if (state.showRepeatOn)
                _buildRepeatOnField(
                  context: context,
                  localizations: localizations,
                  state: state,
                ),

              /// Priority
              InputFieldDecoration(
                labelText: localizations.priority,
                child: BlocSelector<AddTaskCubit, AddTaskState, ExtraInput>(
                  selector: (state) => state.priority,
                  builder: (context, priority) {
                    return CustomDropDown(
                      items: _priorityItems,
                      focus: _priorityFocusNode,
                      dropDownPadding: false,
                      value: priority.value.isEmpty ? null : priority.value,
                      onChanged: (value) {
                        context.read<AddTaskCubit>().onPriorityChanged(value ?? '');
                        _descriptionFocusNode.requestFocus();
                      },
                      hintText: localizations.selectPriority,
                    );
                  },
                ),
              ),

              /// Description
              InputFieldDecoration(
                labelText: localizations.description,
                child: BlocSelector<AddTaskCubit, AddTaskState, ExtraInput>(
                  selector: (state) => state.description,
                  builder: (context, value) {
                    return CommonTextField(
                      controller: _descriptionController,
                      focusNode: _descriptionFocusNode,
                      maxLines: 5,
                      inputFormatters: [LengthLimitingTextInputFormatter(500)],
                      hintText: localizations.pleaseEnterTaskDescription,
                      textInputAction: TextInputAction.done,
                      onChanged: (value) => context.read<AddTaskCubit>().onDescriptionChanged(value),
                      errorText: value.getErrorMessage(context),
                      maxLength: 500,
                    );
                  },
                ),
              ),

              /// Upload Image
              BlocSelector<
                AddTaskCubit,
                AddTaskState,
                ({List<dynamic> filePathList, List<DocumentResponseModel> taskDocuments})
              >(
                selector: (state) => (filePathList: state.selectImageList, taskDocuments: state.taskDocuments),
                builder: (context, stateData) {
                  final filePathList = stateData.filePathList;
                  return InputFieldDecoration(
                    labelText: localizations.taskDocuments,
                    child: filePathList.isNotEmpty
                        ? BuildFileGrid(
                            onDocumentTap: (filePath) {
                              context.push('${context.currentPath}/document-view', extra: filePath);
                            },
                            onRemoveFile: (index) {
                              context.read<AddTaskCubit>().removeFile(index);
                            },
                            selectImageList: filePathList,
                            onAddMoreDocuments: () => _pickTaskDocuments(context, currentFileCount: filePathList.length),
                          )
                        : CommonTextField(
                            controller: _documentController,
                            focusNode: _documentFocusNode,
                            readOnly: true,
                            hintText: localizations.uploadDocuments,
                            suffixIcon: SvgImageFromAsset(
                              SvgIcons.icnUploadImage,
                              color: context.colorScheme.onSurface,
                              height: 20,
                              width: 20,
                            ),
                            onTap: () => _pickTaskDocuments(context, currentFileCount: filePathList.length),
                            textInputAction: TextInputAction.done,
                          ),
                  );
                },
              ),
            ],
          );
        },
      ),
    );
  }

  Future<void> _pickTaskDocuments(BuildContext context, {required int currentFileCount}) {
    return onPickDocuments(
      context,
      currentFileCount: currentFileCount,
      maxFilesCount: _maxFiles,
      onFilesPicked: (files) => context.read<AddTaskCubit>().addToFiles(files),
    );
  }

  String _localizedDayLabel(AppLocalizations localizations, String fallback) {
    return switch (fallback) {
      'Sunday' => localizations.sunday,
      'Monday' => localizations.monday,
      'Tuesday' => localizations.tuesday,
      'Wednesday' => localizations.wednesday,
      'Thursday' => localizations.thursday,
      'Friday' => localizations.friday,
      'Saturday' => localizations.saturday,
      _ => fallback,
    };
  }

  Future<void> pickDate({
    required BuildContext context,
    required TextEditingController controller,
    required void Function(String formattedDate) onChanged,
    DateTime? minSelectableDate,
    DateTime? maxSelectableDate,
  }) async {
    final commonRepository = RepositoryProvider.of<CommonRepository>(context);
    final timezone = commonRepository.getCompanyTimeZone();
    final now = getTimezoneCurrentDate(timezone);

    final defaultLastDate = DateTime(2100, 1, 1);

    final firstDate = minSelectableDate ?? now;
    final lastDate = maxSelectableDate ?? defaultLastDate;

    DateTime initialDate;
    if (controller.text.isNotEmpty) {
      try {
        initialDate = DateFormat('yyyy-MM-dd').parse(controller.text);
      } catch (_) {
        initialDate = now;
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
