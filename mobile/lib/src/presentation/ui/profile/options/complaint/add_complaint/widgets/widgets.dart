import 'package:common_extensions/common_extensions.dart';
import 'package:file_picker/file_picker.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:go_router/go_router.dart';
import 'package:image_picker/image_picker.dart';
import 'package:path/path.dart' as p;
import 'package:security_saas/src/app/routes/routes.dart';
import 'package:security_saas/src/data/services/network/response/complaint_response_data.dart';
import 'package:security_saas/src/data/services/network/response/document_response_model.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/complaint/add_complaint/logic/add_complaint_cubit.dart';
import 'package:security_saas/src/presentation/ui/profile/options/complaint/add_complaint/logic/add_complaint_state.dart';
import 'package:security_saas/src/presentation/ui/profile/options/edit_profile/widgets/widgets.dart';
import 'package:security_saas/src/presentation/ui/profile/widgets/profile_widgets.dart';
import 'package:security_saas/src/utils/enum.dart';
import 'package:security_saas/src/utils/form_inputs/extra_field.dart';

const int _maxComplaintDocuments = 6;
const List<String> _complaintDocumentExtensions = ['pdf', 'jpeg', 'jpg', 'png', 'webp'];

Future<List<dynamic>> _validateComplaintPickerFiles(
  BuildContext context,
  List<dynamic> files, {
  required int currentFileCount,
  int maxFileSizeMb = 30,
}) async {
  final unsupportedFiles = <dynamic>[];
  final overSizedFiles = <dynamic>[];
  final validFiles = <dynamic>[];

  for (final file in files) {
    String? fileExtension;
    int? fileSizeBytes;
    var hasData = false;

    if (file is PlatformFile) {
      fileExtension = file.extension?.toLowerCase();
      fileSizeBytes = file.size;
      hasData = file.bytes != null || file.path != null;
    } else if (file is XFile) {
      fileExtension = p.extension(file.path).replaceFirst('.', '').toLowerCase();
      fileSizeBytes = await file.length();
      hasData = file.path.isNotEmpty;
    }

    if (fileExtension == null || !_complaintDocumentExtensions.contains(fileExtension)) {
      unsupportedFiles.add(file);
    } else if (fileSizeBytes != null && (fileSizeBytes / (1024 * 1024)) > maxFileSizeMb) {
      overSizedFiles.add(file);
    } else if (hasData) {
      validFiles.add(file);
    }
  }

  if (unsupportedFiles.isNotEmpty && context.mounted) {
    showErrorMessage(context: context, content: context.localizations.filesUnsupportedTypeDesc);
  }

  if (overSizedFiles.isNotEmpty && context.mounted) {
    showErrorMessage(context: context, content: context.localizations.fileSizeLimit(maxFileSizeMb));
  }

  final remainingSlots = _maxComplaintDocuments - currentFileCount;
  if (validFiles.length > remainingSlots && context.mounted) {
    showErrorMessage(context: context, content: context.localizations.fileCountLimit(_maxComplaintDocuments));
    return validFiles.take(remainingSlots).toList();
  }

  return validFiles;
}

Future<void> _processPickedComplaintDocuments(
  BuildContext context,
  List<dynamic> files, {
  required int currentFileCount,
}) async {
  if (!context.mounted) return;

  final cubit = context.read<AddComplaintCubit>();
  cubit.setDocumentsProcessing(true);
  try {
    final validFiles = await _validateComplaintPickerFiles(
      context,
      files,
      currentFileCount: currentFileCount,
    );
    if (validFiles.isNotEmpty && context.mounted) {
      await cubit.processPickedDocuments(validFiles);
      if (context.mounted) {
        FocusManager.instance.primaryFocus?.requestFocus(FocusNode());
      }
    }
  } finally {
    if (context.mounted) {
      cubit.setDocumentsProcessing(false);
    }
  }
}

Future<void> _pickComplaintDocuments(BuildContext context, {required int currentFileCount}) {
  return onPickDocuments(
    context,
    currentFileCount: currentFileCount,
    maxFilesCount: _maxComplaintDocuments,
    onFilesPicked: (files) {
      _processPickedComplaintDocuments(context, files, currentFileCount: currentFileCount);
    },
  );
}

class AddComplaintForm extends StatefulWidget {
  const AddComplaintForm({super.key, required this.args});

  final ComplaintResponseData args;

  @override
  State<AddComplaintForm> createState() => _AddComplaintFormState();
}

class _AddComplaintFormState extends State<AddComplaintForm> {
  late final TextEditingController _titleController;
  late final TextEditingController _descriptionController;
  late final TextEditingController _documentController;
  late final FocusNode _titleFocusNode;
  late final FocusNode _descriptionFocusNode;
  late final FocusNode _documentFocusNode;
  late final FocusNode _assignRoleFocusNode;
  late final FocusNode _priorityFocusNode;

  @override
  void initState() {
    final cubit = context.read<AddComplaintCubit>();
    final state = cubit.state;
    final args = widget.args;
    final isEdit = args.id != null;
    if (isEdit) {
      cubit.setData(
        title: args.subject ?? '',
        description: args.description ?? '',
        selectImageList: args.documents?.map((e) => e.fileUrl).toList() ?? [],
        taskDocuments: args.documents ?? [],
        priority: ComplaintPriority.fromValue(args.priority).label,
      );
    }
    WidgetsBinding.instance.addPostFrameCallback((_) {
      cubit.getComplaintRolesList();
    });
    _titleController = TextEditingController(text: isEdit ? args.subject ?? '' : state.title.value);
    _descriptionController = TextEditingController(text: isEdit ? args.description ?? '' : state.description.value);
    _documentController = TextEditingController();
    _titleFocusNode = FocusNode();
    _descriptionFocusNode = FocusNode();
    _documentFocusNode = FocusNode();
    _assignRoleFocusNode = FocusNode();
    _priorityFocusNode = FocusNode();
    super.initState();
  }

  @override
  void dispose() {
    _titleController.dispose();
    _descriptionController.dispose();
    _documentController.dispose();
    _titleFocusNode.dispose();
    _descriptionFocusNode.dispose();
    _documentFocusNode.dispose();
    _assignRoleFocusNode.dispose();
    _priorityFocusNode.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final l10n = context.localizations;
    return AutofillGroup(
      child: Column(
        spacing: Spacing.medium,
        children: [
          InputFieldDecoration(
            labelText: l10n.title,
            child: BlocSelector<AddComplaintCubit, AddComplaintState, ExtraInput>(
              selector: (state) => state.title,
              builder: (context, title) {
                return CommonTextField(
                  controller: _titleController,
                  focusNode: _titleFocusNode,
                  hintText: l10n.pleaseEnterTitle,
                  onChanged: context.read<AddComplaintCubit>().onTitleChanged,
                  onEditingComplete: () => _descriptionFocusNode.requestFocus(),
                  errorText: title.getErrorMessage(context),
                );
              },
            ),
          ),
          InputFieldDecoration(
            labelText: l10n.description,
            child: BlocSelector<AddComplaintCubit, AddComplaintState, ExtraInput>(
              selector: (state) => state.description,
              builder: (context, description) {
                return CommonTextField(
                  controller: _descriptionController,
                  focusNode: _descriptionFocusNode,
                  maxLines: 5,
                  maxLength: 500,
                  inputFormatters: [LengthLimitingTextInputFormatter(500)],
                  hintText: l10n.pleaseEnterDescription,
                  onChanged: context.read<AddComplaintCubit>().onDescriptionChanged,
                  errorText: description.getErrorMessage(context),
                );
              },
            ),
          ),
          InputFieldDecoration(
            labelText: l10n.assignTo,
            child:
                BlocSelector<
                  AddComplaintCubit,
                  AddComplaintState,
                  ({ExtraInput assignRole, List<String> roleNames, bool isRolesLoading, bool rolesLoadFailed})
                >(
                  selector: (state) => (
                    assignRole: state.assignRole,
                    roleNames: state.complaintRoleList
                        .map((role) => role.roleName ?? '')
                        .where((name) => name.isNotEmpty)
                        .toList(),
                    isRolesLoading: state.isRolesLoading,
                    rolesLoadFailed: state.rolesLoadFailed,
                  ),
                  builder: (context, value) {
                    final assignRole = value.assignRole;
                    return CustomDropDown<String>(
                      key: ValueKey('${value.roleNames.length}_${value.isRolesLoading}_${assignRole.value}'),
                      items: value.roleNames,
                      focus: _assignRoleFocusNode,
                      value: assignRole.value.isEmpty ? null : assignRole.value,
                      hintText: l10n.selectRole,
                      canPick: !value.isRolesLoading,
                      noDataText: value.rolesLoadFailed ? l10n.noDataFound : l10n.noDataFound,
                      onChanged: value.isRolesLoading
                          ? (_) {}
                          : (selectedRole) => context.read<AddComplaintCubit>().assignRoleOnChange(selectedRole ?? ''),
                    );
                  },
                ),
          ),
          InputFieldDecoration(
            labelText: l10n.priority,
            child: BlocSelector<AddComplaintCubit, AddComplaintState, ExtraInput>(
              selector: (state) => state.priority,
              builder: (context, priority) {
                return CustomDropDown<String>(
                  items: ComplaintPriority.values.map((e) => e.label).toList(),
                  focus: _priorityFocusNode,
                  value: priority.value.isEmpty ? null : priority.value,
                  hintText: l10n.selectPriority,
                  onChanged: (selectedPriority) =>
                      context.read<AddComplaintCubit>().onPriorityChanged(selectedPriority ?? ''),
                );
              },
            ),
          ),
          BlocSelector<
            AddComplaintCubit,
            AddComplaintState,
            ({List<dynamic> filePathList, List<DocumentResponseModel> taskDocuments})
          >(
            selector: (state) => (filePathList: state.selectImageList, taskDocuments: state.taskDocuments),
            builder: (context, stateData) {
              final filePathList = stateData.filePathList;
              return InputFieldDecoration(
                labelText: l10n.documents,
                child: filePathList.isNotEmpty
                    ? BuildFileGrid(
                        onDocumentTap: (filePath) =>
                            context.push('${context.currentPath}/document-view', extra: filePath),
                        onRemoveFile: (index) => context.read<AddComplaintCubit>().removeFile(index),
                        selectImageList: filePathList,
                        onAddMoreDocuments: () => _pickComplaintDocuments(context, currentFileCount: filePathList.length),
                      )
                    : CommonTextField(
                        controller: _documentController,
                        focusNode: _documentFocusNode,
                        readOnly: true,
                        hintText: l10n.uploadDocuments,
                        suffixIcon: SvgImageFromAsset(
                          SvgIcons.icnUploadImage,
                          color: context.colorScheme.onSurface,
                          height: 20,
                          width: 20,
                        ),
                        onTap: () => _pickComplaintDocuments(context, currentFileCount: filePathList.length),
                      ),
              );
            },
          ),
        ],
      ),
    );
  }
}
