import 'package:common_extensions/common_extensions.dart';
import 'package:file_picker/file_picker.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:go_router/go_router.dart';
import 'package:image_picker/image_picker.dart';
import 'package:path/path.dart' as p;
import 'package:security_saas/src/app/routes/routes.dart';
import 'package:security_saas/src/data/model/send_notification_role_data.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/edit_profile/widgets/widgets.dart';
import 'package:security_saas/src/presentation/ui/profile/widgets/profile_widgets.dart';
import 'package:security_saas/src/presentation/ui/settings/option/announcement/add/logic/add_announcement_cubit.dart';
import 'package:security_saas/src/presentation/ui/settings/option/announcement/add/logic/add_announcement_state.dart';
import 'package:security_saas/src/presentation/ui/settings/option/send_notification/add/widgets/widgets.dart';
import 'package:security_saas/src/utils/enum.dart';
import 'package:security_saas/src/utils/form_inputs/extra_field.dart';

const int _maxNewsDocuments = 6;
const List<String> _newsDocumentExtensions = ['pdf', 'jpeg', 'jpg', 'png', 'webp'];

/// Audiences match the web Send To list.
const List<UserType> newsTargetTypes = [
  UserType.company,
  UserType.siteManagement,
  UserType.siteSupervisor,
  UserType.guard,
];

String _newsAudienceLabel(UserType? type, AppLocalizations l10n) {
  return switch (type) {
    UserType.company => l10n.company,
    UserType.siteManagement => l10n.sitesManagement,
    UserType.siteSupervisor => l10n.siteSupervisor,
    UserType.guard => l10n.employee,
    _ => type?.getLocalizedValue() ?? '',
  };
}

Future<List<dynamic>> _validateNewsPickerFiles(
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

    if (fileExtension == null || !_newsDocumentExtensions.contains(fileExtension)) {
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

  final remainingSlots = _maxNewsDocuments - currentFileCount;
  if (validFiles.length > remainingSlots && context.mounted) {
    showErrorMessage(context: context, content: context.localizations.fileCountLimit(_maxNewsDocuments));
    return validFiles.take(remainingSlots).toList();
  }

  return validFiles;
}

Future<void> _processPickedNewsDocuments(BuildContext context, List<dynamic> files, {required int currentFileCount}) async {
  if (!context.mounted) return;

  final cubit = context.read<AddAnnouncementCubit>();
  cubit.setDocumentsProcessing(true);
  try {
    final validFiles = await _validateNewsPickerFiles(context, files, currentFileCount: currentFileCount);
    if (validFiles.isNotEmpty && context.mounted) {
      await cubit.processPickedDocuments(validFiles);
    }
  } finally {
    if (context.mounted) {
      cubit.setDocumentsProcessing(false);
    }
  }
}

Future<void> _pickNewsDocuments(BuildContext context, {required int currentFileCount}) {
  return onPickDocuments(
    context,
    currentFileCount: currentFileCount,
    maxFilesCount: _maxNewsDocuments,
    onFilesPicked: (files) => _processPickedNewsDocuments(context, files, currentFileCount: currentFileCount),
  );
}

class AddAnnouncementForm extends StatefulWidget {
  const AddAnnouncementForm({super.key});

  @override
  State<AddAnnouncementForm> createState() => _AddAnnouncementFormState();
}

class _AddAnnouncementFormState extends State<AddAnnouncementForm> with TickerProviderStateMixin {
  late final TabController _titleTabController;
  late final TabController _descTabController;
  late final TextEditingController _titleController;
  late final TextEditingController _documentController;
  late final FocusNode _descriptionFocusNode;
  late String _currentTitleLangCode;
  late String _currentDescLangCode;

  @override
  void initState() {
    super.initState();
    _currentTitleLangCode = kFormLanguageCodes.first;
    _currentDescLangCode = kFormLanguageCodes.first;
    _titleTabController = TabController(length: kFormLanguageCodes.length, vsync: this);
    _descTabController = TabController(length: kFormLanguageCodes.length, vsync: this);
    _titleController = TextEditingController();
    _documentController = TextEditingController();
    _descriptionFocusNode = FocusNode();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      _syncTitle(context.read<AddAnnouncementCubit>().state);
    });
  }

  @override
  void dispose() {
    _titleTabController.dispose();
    _descTabController.dispose();
    _titleController.dispose();
    _documentController.dispose();
    _descriptionFocusNode.dispose();
    super.dispose();
  }

  void _syncTitle(AddAnnouncementState state) {
    _titleController.text = state.contents[_currentTitleLangCode]?.title.value ?? '';
  }

  void _onTitleLanguageChanged(String langCode) {
    setState(() {
      _currentTitleLangCode = langCode;
      _currentDescLangCode = langCode;
      _syncTitle(context.read<AddAnnouncementCubit>().state);
    });
  }

  void _onDescLanguageChanged(String langCode) {
    setState(() => _currentDescLangCode = langCode);
  }

  String? _titleErrorText(BuildContext context, ExtraInput input) {
    if (input.isPure || input.error == null) return null;
    if (input.error == ExtraInputError.minLength) {
      return context.localizations.titleMinLengthError(input.minLength);
    }
    return input.getErrorMessage(context);
  }

  String? _descriptionErrorText(BuildContext context, ExtraInput input) {
    if (input.isPure || input.error == null) return null;
    if (input.error == ExtraInputError.minLength) {
      return context.localizations.descriptionMinLengthError(input.minLength);
    }
    return input.getErrorMessage(context);
  }

  @override
  Widget build(BuildContext context) {
    final l10n = context.localizations;
    final cubit = context.read<AddAnnouncementCubit>();

    return BlocBuilder<AddAnnouncementCubit, AddAnnouncementState>(
      builder: (context, state) {
        final content = state.contents[_currentTitleLangCode];
        final isCompanyTarget = state.targetType == UserType.company;
        final rolesForSelection = <SendNotificationRoleData>[
          const SendNotificationRoleData(id: allRolesId, roleName: 'All', roleCode: allRolesId),
          ...state.rolesList,
        ];
        final filePathList = state.selectImageList;

        return Column(
          spacing: Spacing.medium,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            // ── Multi-language Title + Description (common widget) ──────────
            MultiLanguageContentField(
              shareLanguageTabs: true,
              titleTabController: _titleTabController,
              titleController: _titleController,
              currentTitleLangCode: _currentTitleLangCode,
              onTitleLanguageChanged: _onTitleLanguageChanged,
              onTitleChanged: (value) => cubit.onTitleChanged(_currentTitleLangCode, value),
              descTabController: _descTabController,
              currentDescLangCode: _currentDescLangCode,
              onDescLanguageChanged: _onDescLanguageChanged,
              quillControllers: {
                for (final code in kFormLanguageCodes)
                  code: state.contents[code]!.quillController,
              },
              descFocusNode: _descriptionFocusNode,
              titleHasError: content != null && !content.title.isPure && content.title.error != null,
              titleErrorText: content == null ? null : _titleErrorText(context, content.title),
              descHasError: () {
                final dc = state.contents[_currentDescLangCode];
                return dc != null && !dc.description.isPure && dc.description.error != null;
              }(),
              descErrorText: () {
                final dc = state.contents[_currentDescLangCode];
                return dc == null ? null : _descriptionErrorText(context, dc.description);
              }(),
            ),

            // ── Send To ────────────────────────────────────────────────────
            InputFieldDecoration(
              labelText: '${l10n.sendTo} *',
              child: CustomDropDown<UserType>(
                items: newsTargetTypes,
                value: state.targetType,
                dropDownPadding: false,
                hintText: '',
                itemModel: (value) => _newsAudienceLabel(value, l10n),
                onChanged: (value) {
                  if (value == null) return;
                  cubit.onTargetTypeChanged(value);
                },
              ),
            ),
            if (isCompanyTarget)
              InputFieldDecoration(
                labelText: '${l10n.roles} *',
                child: MultiSelectField<SendNotificationRoleData>(
                  items: rolesForSelection,
                  selectedIds: state.selectedRoleIds,
                  idOf: (item) => item.id,
                  labelOf: (item) => item.id == allRolesId ? l10n.all : (item.roleName ?? ''),
                  loading: state.rolesLoading,
                  hintText: l10n.selectRoles,
                  dialogTitle: l10n.selectRoles,
                  noDataText: l10n.noRolesAvailable,
                  onChanged: cubit.onRolesChanged,
                ),
              ),
            InputFieldDecoration(
              labelText: l10n.documents,
              child: filePathList.isNotEmpty
                  ? BuildFileGrid(
                      onDocumentTap: (filePath) => context.push('${context.currentPath}/document-view', extra: filePath),
                      onRemoveFile: cubit.removeFile,
                      selectImageList: filePathList,
                      onAddMoreDocuments: () => _pickNewsDocuments(context, currentFileCount: filePathList.length),
                    )
                  : CommonTextField(
                      controller: _documentController,
                      readOnly: true,
                      hintText: l10n.uploadDocuments,
                      suffixIcon: SvgImageFromAsset(
                        SvgIcons.icnUploadImage,
                        color: context.colorScheme.onSurface,
                        height: 20,
                        width: 20,
                      ),
                      onTap: () => _pickNewsDocuments(context, currentFileCount: filePathList.length),
                    ),
            ),
          ],
        );
      },
    );
  }
}
