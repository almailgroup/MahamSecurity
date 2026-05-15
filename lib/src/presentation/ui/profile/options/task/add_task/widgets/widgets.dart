import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:go_router/go_router.dart';
import 'package:intl/intl.dart';
import 'package:security_saas/src/app/routes/routes.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/services/network/response/document_response_model.dart';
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

class AddTaskForm extends StatefulWidget {
  final TaskResponseData args;

  const AddTaskForm({super.key, required this.args});

  @override
  State<AddTaskForm> createState() => _AddTaskFormState();
}

class _AddTaskFormState extends State<AddTaskForm> {
  late final TextEditingController _titleController;
  late final TextEditingController _fromDateController;
  late final TextEditingController _toDateController;
  late final TextEditingController _descriptionController;
  late final TextEditingController _documentController;
  late final TextEditingController _guardController;

  late final FocusNode _titleFocusNode;
  late final FocusNode _guardFocusNode;
  late final FocusNode _taskTypeFocusNode;
  late final FocusNode _fromDateFocusNode;
  late final FocusNode _toDateFocusNode;
  late final FocusNode _descriptionFocusNode;
  late final FocusNode _documentFocusNode;

  @override
  void dispose() {
    _fromDateController.dispose();
    _toDateController.dispose();
    _descriptionController.dispose();
    _guardController.dispose();

    _titleFocusNode.dispose();
    _taskTypeFocusNode.dispose();
    _guardFocusNode.dispose();
    _fromDateFocusNode.dispose();
    _toDateFocusNode.dispose();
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

    final commonRepository = RepositoryProvider.of<CommonRepository>(context);
    final timezone = commonRepository.getCompanyTimeZone();

    if (isEdit) {
      _setEditData(cubit, args, timezone);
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
    _guardController = TextEditingController(text: isEdit ? args.guard?.name ?? '' : state.guard.value);

    _titleFocusNode = FocusNode();
    _taskTypeFocusNode = FocusNode();
    _guardFocusNode = FocusNode();
    _fromDateFocusNode = FocusNode();
    _toDateFocusNode = FocusNode();
    _descriptionFocusNode = FocusNode();
    _documentFocusNode = FocusNode();

    super.initState();
  }

  void _setEditData(AddTaskCubit cubit, TaskResponseData args, String timezone) {
    cubit.setData(
      title: args.title ?? '',
      guard: args.guard?.name ?? '',
      startDate: args.startDate?.convertUtcToZone(timezone) ?? '',
      endDate: args.endDate?.convertUtcToZone(timezone) ?? '',
      type: args.type?.name ?? '',
      description: args.description ?? '',
      selectImageList: args.taskDocument?.map((e) => e.fileUrl).toList() ?? [],
      taskDocuments: args.taskDocument ?? [],
    );
  }

  @override
  Widget build(BuildContext context) {
    final localizations = context.localizations;
    final isEdit = widget.args.moduleType == FormActionType.edit.value;
    final commonRepository = RepositoryProvider.of<CommonRepository>(context);
    final timezone = commonRepository.getCompanyTimeZone();

    return AutofillGroup(
      child: Column(
        spacing: Spacing.medium,
        children: [
          ///task title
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
                  onEditingComplete: () => _guardFocusNode.requestFocus(),
                  errorText: userName.getErrorMessage(context),
                );
              },
            ),
          ),

          ///guard
          InputFieldDecoration(
            labelText: localizations.guard,
            child: BlocSelector<AddTaskCubit, AddTaskState, ({ExtraInput guard, List<GuardResponseData> guardList})>(
              selector: (state) => (guard: state.guard, guardList: state.guardList),
              builder: (context, value) {
                final guard = value.guard;
                final guardList = value.guardList
                    .where((e) => e.isActive == ActiveStatus.active.value)
                    .map((e) => e.name ?? '')
                    .toList();
                return CommonTextField(
                  controller: _guardController,
                  focusNode: _guardFocusNode,
                  readOnly: true,
                  hintText: localizations.selectGuard,
                  onTap: () async {
                    context
                        .push(
                          '${context.currentPath}/common-list',
                          extra: CommonListArgs(
                            data: guardList,
                            title: localizations.guardListTitle,
                            selectedItem: guard.value,
                          ),
                        )
                        .then((value) {
                          if (value != null) {
                            if (context.mounted) {
                              context.read<AddTaskCubit>().onGuardChanged(value.toString());
                              _guardController.text = value.toString();
                            }
                            _taskTypeFocusNode.requestFocus();
                          }
                        });
                  },
                  textInputAction: TextInputAction.next,
                  onChanged: (value) => context.read<AddTaskCubit>().onGuardChanged(value),
                );
              },
            ),
          ),

          ///task type
          InputFieldDecoration(
            labelText: localizations.taskType,
            child: BlocSelector<AddTaskCubit, AddTaskState, ExtraInput>(
              selector: (state) => state.taskType,
              builder: (context, taskType) {
                return CustomDropDown(
                  items: TaskType.values
                      .where((e) => e.value != null)
                      .map((e) => e.name.toLowerCase().capitalize)
                      .toList(),
                  focus: _taskTypeFocusNode,
                  dropDownPadding: false,
                  value: taskType.value,
                  onChanged: (value) {
                    context.read<AddTaskCubit>().onTaskTypeChanged(value ?? '');
                    _fromDateFocusNode.requestFocus();
                  },
                  hintText: localizations.pleaseSelectTaskType,
                );
              },
            ),
          ),

          /// from date to date
          Row(
            spacing: Spacing.small,
            children: [
              Expanded(
                child: InputFieldDecoration(
                  labelText: localizations.from,
                  child: BlocSelector<AddTaskCubit, AddTaskState, ExtraInput>(
                    selector: (state) => state.fromDate,
                    builder: (context, dateOfBirth) {
                      return CommonTextField(
                        controller: _fromDateController,
                        focusNode: _fromDateFocusNode,
                        hintText: localizations.selectFromDate,
                        readOnly: true,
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
                          DateTime? fromDate;
                          await pickDate(
                            context: context,
                            controller: _fromDateController,
                            minSelectableDate: fromDate ?? getTimezoneCurrentDate(timezone),
                            onChanged: (date) {
                              final cubit = context.read<AddTaskCubit>();
                              final toDateText = _toDateController.text;
                              if (toDateText.isNotEmpty) {
                                try {
                                  final from = DateFormat('yyyy-MM-dd').parse(date);
                                  final to = DateFormat('yyyy-MM-dd').parse(toDateText);
                                  if (from.isAfter(to)) {
                                    _toDateController.clear(); // Clear controller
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
              ),
              Expanded(
                child: InputFieldDecoration(
                  labelText: localizations.toDate,
                  child: BlocSelector<AddTaskCubit, AddTaskState, ExtraInput>(
                    selector: (state) => state.toDate,
                    builder: (context, toDate) {
                      return CommonTextField(
                        controller: _toDateController,
                        focusNode: _toDateFocusNode,
                        hintText: localizations.selectToDate,
                        readOnly: true,
                        suffixIcon: Icon(Icons.calendar_month, color: context.colorScheme.onSurface),
                        onTap: () async {
                          final fromDateText = _fromDateController.text;
                          DateTime? fromDate;
                          if (fromDateText.isNotEmpty) {
                            try {
                              fromDate = DateFormat('yyyy-MM-dd').parse(fromDateText);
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
                              context.read<AddTaskCubit>().onToDateChanged(date);
                            },
                          );
                        },
                      );
                    },
                  ),
                ),
              ),
            ],
          ),

          ///description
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
                  maxLength: 500,
                );
              },
            ),
          ),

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
                        onAddMoreDocuments: () {
                          if (filePathList.length < 6) {
                            storagePermission(context, () async {
                              List<dynamic>? files = await pickFiles(
                                context: context,
                                allowedExtensions: ['pdf', 'jpeg', 'jpg', 'png', 'webp', 'pdf'],
                                allowMultiple: true,
                                maxFileSizeMb: 30,
                                maxFilesCount: 6,
                                currentFileCount: filePathList.length,
                              );
                              if (context.mounted) {
                                context.read<AddTaskCubit>().addToFiles(files);
                                FocusManager.instance.primaryFocus?.requestFocus(FocusNode());
                              }
                            });
                          } else {
                            showErrorMessage(context: context, content: context.localizations.fileCountLimit(6));
                          }
                        },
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
                        onTap: () async {
                          storagePermission(context, () async {
                            List<dynamic>? files = await pickFiles(
                              context: context,
                              allowedExtensions: ['pdf', 'jpeg', 'jpg', 'png', 'webp'],
                              allowMultiple: true,
                              maxFileSizeMb: 30,
                              maxFilesCount: 6,
                              currentFileCount: filePathList.length,
                            );
                            if (context.mounted && (files).isNotEmpty) {
                              context.read<AddTaskCubit>().addToFiles(files);
                              FocusManager.instance.primaryFocus?.requestFocus(FocusNode());
                            }
                          });
                        },
                        textInputAction: TextInputAction.done,
                      ),
              );
            },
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
