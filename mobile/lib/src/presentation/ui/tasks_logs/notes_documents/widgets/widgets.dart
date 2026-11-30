import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:go_router/go_router.dart';
import 'package:security_saas/src/app/routes/routes.dart';
import 'package:security_saas/src/data/services/network/response/document_response_model.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/edit_profile/widgets/widgets.dart';
import 'package:security_saas/src/presentation/ui/profile/widgets/document_view.dart';
import 'package:security_saas/src/presentation/ui/profile/widgets/profile_widgets.dart';
import 'package:security_saas/src/presentation/ui/tasks_logs/notes_documents/logic/attach_notes_document_cubit.dart';
import 'package:security_saas/src/presentation/ui/tasks_logs/notes_documents/logic/attach_notes_document_state.dart';
import 'package:security_saas/src/utils/enum.dart';
import 'package:security_saas/src/utils/form_inputs/extra_field.dart';

class AttachDocumentArgs {
  final String? taskId;
  final List<DocumentResponseModel>? scheduledTaskDocuments;
  final String? notes;
  final int? status;
  /// True if the task already has at least one saved note from a previous update.
  final bool hasExistingNotes;

  const AttachDocumentArgs({
    this.taskId,
    this.scheduledTaskDocuments,
    this.notes,
    this.status,
    this.hasExistingNotes = false,
  });

  Map<String, dynamic> toMap() {
    return {
      'taskId': taskId,
      'scheduledTaskDocuments': scheduledTaskDocuments,
      'notes': notes,
      'status': status,
      'hasExistingNotes': hasExistingNotes,
    };
  }

  factory AttachDocumentArgs.fromMap(Map<String, dynamic> map) {
    return AttachDocumentArgs(
      taskId: map['taskId'] as String?,
      scheduledTaskDocuments: map['scheduledTaskDocuments'] as List<DocumentResponseModel>?,
      notes: map['notes'] as String?,
      status: map['status'] as int?,
      hasExistingNotes: map['hasExistingNotes'] as bool? ?? false,
    );
  }
}

class AttachNotesDocumentsForm extends StatefulWidget {
  const AttachNotesDocumentsForm({super.key});

  @override
  State<AttachNotesDocumentsForm> createState() => _AttachNotesDocumentsFormState();
}

class _AttachNotesDocumentsFormState extends State<AttachNotesDocumentsForm> {
  late final TextEditingController _notesController;
  late final TextEditingController _documentController;

  late final FocusNode _notesFocusNode;
  late final FocusNode _documentFocusNode;

  @override
  void dispose() {
    _notesController.dispose();
    _documentController.dispose();

    _notesFocusNode.dispose();
    _documentFocusNode.dispose();

    super.dispose();
  }

  @override
  void initState() {
    final state = context.read<AttachNotesDocumentsCubit>().state;
    _notesController = TextEditingController(text: state.args?.notes);
    _documentController = TextEditingController();

    _notesFocusNode = FocusNode();
    _documentFocusNode = FocusNode();

    _setData(context.read<AttachNotesDocumentsCubit>(), state.args ?? const AttachDocumentArgs());

    super.initState();
  }

  void _setData(AttachNotesDocumentsCubit cubit, AttachDocumentArgs args) {
    cubit.setData(
      selectImageList: [],
      notes: ExtraInput.pure(args.notes ?? '', 2, 255, false, false),
      taskDocuments: args.scheduledTaskDocuments ?? [],
      taskStatus: args.status ?? TasksStatus.pending.value,
    );
  }

  /// Allowed status options based on the task's current status.
  /// Reverse transitions (e.g. in-progress → pending) are not permitted.
  List<TasksStatus> _selectableTaskStatuses(int? originalStatus) {
    if (originalStatus == TasksStatus.completed.value) {
      return [TasksStatus.completed];
    }
    return [TasksStatus.inProgress, TasksStatus.completed];
  }

  TasksStatus? _taskStatusFromValue(int? statusValue) {
    return TasksStatus.values.firstWhereOrNull((status) => status.value == statusValue);
  }

  @override
  Widget build(BuildContext context) {
    final localizations = context.localizations;

    return AutofillGroup(
      child: Column(
        spacing: Spacing.small,
        children: [
          ///task status
          InputFieldDecoration(
            labelText: localizations.status,
            child: BlocSelector<
              AttachNotesDocumentsCubit,
              AttachNotesDocumentsState,
              ({int? taskStatus, int? originalStatus})
            >(
              selector: (state) => (taskStatus: state.taskStatus, originalStatus: state.args?.status),
              builder: (context, statusData) {
                final taskStatus = statusData.taskStatus ?? statusData.originalStatus ?? TasksStatus.pending.value;
                final originalStatus = statusData.originalStatus;
                final allowedStatuses = _selectableTaskStatuses(originalStatus);
                final selectedStatus = _taskStatusFromValue(taskStatus);
                final isStatusLocked = originalStatus == TasksStatus.completed.value;

                 return CustomDropDown(
                  fieldBorderColor: selectedStatus?.color,
                  canPick: !isStatusLocked,
                  isReadOnly: isStatusLocked,
                  items: allowedStatuses.map((e) => e.getLocalizedValue()).toList(),
                  value: selectedStatus?.getLocalizedValue(),
                  onChanged: isStatusLocked
                      ? null
                      : (value) {
                          final matchType = TasksStatus.values.firstWhereOrNull((e) => e.getLocalizedValue() == value);
                          if (matchType != null && matchType.value != null) {
                            context.read<AttachNotesDocumentsCubit>().onTaskStatusChanged(matchType.value!);
                          }
                        },
                  hintText: localizations.status,
                );
              },
            ),
          ),

          ///task notes
          BlocSelector<AttachNotesDocumentsCubit, AttachNotesDocumentsState, ({ExtraInput notes, bool isRequired})>(
            selector: (state) => (notes: state.notes, isRequired: state.requiresCompletionDetails),
            builder: (context, notesData) {
              return InputFieldDecoration(
                labelText: localizations.notes,
                isRequired: notesData.isRequired,
                child: CommonTextField(
                  controller: _notesController,
                  focusNode: _notesFocusNode,
                  hintText: context.localizations.pleaseAddNotes,
                  textInputAction: TextInputAction.next,
                  inputFormatters: [LengthLimitingTextInputFormatter(255)],
                  maxLines: 5,
                  onChanged: (value) => context.read<AttachNotesDocumentsCubit>().onNotesChanged(value),
                  errorText: notesData.notes.getErrorMessage(context),
                  onEditingComplete: () => _documentFocusNode.requestFocus(),
                ),
              );
            },
          ),

          ///task documents
          BlocSelector<
            AttachNotesDocumentsCubit,
            AttachNotesDocumentsState,
            ({List<dynamic> filePathList, bool isCompletion, bool documentRequired})
          >(
            selector: (state) => (
              filePathList: state.selectImageList,
              isCompletion: state.requiresCompletionDetails,
              documentRequired: state.requiresCompletionDetails && !state.hasDocuments,
            ),
            builder: (context, stateData) {
              final filePathList = stateData.filePathList;
              final documentError = stateData.documentRequired ? localizations.pleaseSelectDocument : null;
              return InputFieldDecoration(
                labelText: localizations.taskDocuments,
                isRequired: stateData.isCompletion,
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    filePathList.isNotEmpty
                    ? BuildFileGrid(
                        onDocumentTap: (filePath) {
                          try {
                            context.push('${context.currentPath}/document-view', extra: filePath);
                          } catch (e) {
                            Navigator.push(
                              context,
                              MaterialPageRoute<void>(
                                builder: (context) => DocumentView(filePath: filePath),
                              ),
                            );
                          }
                        },
                        onRemoveFile: (index) {
                          context.read<AttachNotesDocumentsCubit>().removeFile(index);
                        },
                        selectImageList: filePathList,
                        onAddMoreDocuments: () {
                          if (filePathList.length < 6) {
                            storagePermission(context, () async {
                              List<dynamic>? files = await pickFiles(
                                context: context,
                                allowedExtensions: ['jpeg', 'jpg', 'png', 'webp', 'pdf'],
                                allowMultiple: true,
                                maxFileSizeMb: 30,
                                maxFilesCount: 6,
                                currentFileCount: filePathList.length,
                              );
                              if (context.mounted && (files).isNotEmpty) {
                                context.read<AttachNotesDocumentsCubit>().addToFiles(files);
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
                        readOnly: true,
                        focusNode: _documentFocusNode,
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
                              allowedExtensions: ['jpeg', 'jpg', 'png', 'webp'],
                              allowMultiple: true,
                              maxFileSizeMb: 30,
                              maxFilesCount: 6,
                              currentFileCount: filePathList.length,
                            );
                            if (context.mounted && (files).isNotEmpty) {
                              context.read<AttachNotesDocumentsCubit>().addToFiles(files);
                              FocusManager.instance.primaryFocus?.requestFocus(FocusNode());
                            }
                          });
                        },
                        textInputAction: TextInputAction.done,
                      ),
                    if (documentError != null)
                      Padding(
                        padding: const EdgeInsets.only(top: Spacing.xSmall, left: Spacing.small),
                        child: Text(
                          documentError,
                          style: context.textTheme.bodySmall?.copyWith(color: context.colorScheme.error),
                        ),
                      ),
                  ],
                ),
              );
            },
          ),
        ],
      ),
    );
  }
}
