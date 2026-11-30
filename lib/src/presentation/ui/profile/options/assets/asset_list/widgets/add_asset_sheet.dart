import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:security_saas/src/data/model/asset_category_model.dart';
import 'package:security_saas/src/data/model/asset_model.dart';
import 'package:security_saas/src/data/repository/asset_repository.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/assets/asset_list/logic/asset_list_bloc.dart';
import 'package:security_saas/src/presentation/ui/profile/options/assets/asset_list/widgets/asset_helpers.dart';
import 'package:security_saas/src/presentation/ui/profile/options/edit_profile/widgets/widgets.dart';
import 'package:security_saas/src/presentation/ui/profile/options/penalties/widgets/penalty_helpers.dart';
import 'package:security_saas/src/presentation/ui/profile/widgets/profile_widgets.dart';
import 'package:security_saas/src/utils/enum.dart';

const int _maxAssetPhotos = 5;
const int _maxAssetPhotoMb = 5;
final _assetNamePattern = RegExp(r'^[\p{L}\p{M}\p{N} ._\-]+$', unicode: true);
final _assetSerialPattern = RegExp(r'^[\p{L}\p{N}._\-/]+$', unicode: true);

Future<bool?> showAddAssetSheet(
  BuildContext context, {
  AssetModel? asset,
  Future<bool> Function({
    required String name,
    required String serialNumber,
    required String category,
    required int condition,
    String? description,
    List<dynamic>? photos,
    String? id,
  })? onSave,
}) {
  return showModalBottomSheet<bool>(
    context: context,
    isScrollControlled: true,
    useSafeArea: true,
    builder: (sheetContext) => _AddAssetSheet(
      parentContext: context,
      asset: asset,
      onSave: onSave,
    ),
  );
}

class _AddAssetSheet extends StatefulWidget {
  const _AddAssetSheet({required this.parentContext, this.asset, this.onSave});

  final BuildContext parentContext;
  final AssetModel? asset;
  final Future<bool> Function({
    required String name,
    required String serialNumber,
    required String category,
    required int condition,
    String? description,
    List<dynamic>? photos,
    String? id,
  })? onSave;

  @override
  State<_AddAssetSheet> createState() => _AddAssetSheetState();
}

class _AddAssetSheetState extends State<_AddAssetSheet> {
  final _formKey = GlobalKey<FormState>();
  late final TextEditingController _nameController;
  late final TextEditingController _serialController;
  late final TextEditingController _descriptionController;
  String? _categoryId;
  int _condition = AssetCondition.good.value;
  final List<dynamic> _photos = [];
  List<AssetCategoryModel> _categories = [];
  bool _loadingCategories = true;

  bool get _isEdit => widget.asset != null;

  @override
  void initState() {
    super.initState();
    final asset = widget.asset;
    _nameController = TextEditingController(text: asset?.name ?? '');
    _serialController = TextEditingController(text: asset?.serialNumber ?? '');
    _descriptionController = TextEditingController(text: asset?.description ?? '');
    _categoryId = asset?.categoryId;
    _condition = asset?.condition ?? AssetCondition.good.value;
    if (asset?.photos.isNotEmpty ?? false) {
      _photos.addAll(asset!.photos);
    }
    _loadCategories();
  }

  Future<void> _loadCategories() async {
    try {
      final categories = await RepositoryProvider.of<AssetRepository>(widget.parentContext).getActiveAssetCategories();
      if (!mounted) return;
      setState(() {
        _categories = List<AssetCategoryModel>.from(categories);
        if (_categoryId != null &&
            _categoryId!.isNotEmpty &&
            !_categories.any((item) => item.id == _categoryId) &&
            widget.asset?.categoryName != null) {
          _categories.insert(
            0,
            AssetCategoryModel(id: _categoryId!, title: widget.asset!.categoryName, isActive: 1),
          );
        }
        _loadingCategories = false;
      });
    } catch (error) {
      if (!mounted) return;
      setState(() => _loadingCategories = false);
      showErrorMessage(context: context, content: assetPickerErrorMessage(error, context.localizations));
    }
  }

  @override
  void dispose() {
    _nameController.dispose();
    _serialController.dispose();
    _descriptionController.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    if (!(_formKey.currentState?.validate() ?? false)) return;
    if (_categoryId == null || _categoryId!.isEmpty) {
      showErrorMessage(context: context, content: context.localizations.assetPleaseSelectCategory);
      return;
    }

    final save = widget.onSave ?? widget.parentContext.read<AssetListBloc>().saveAsset;
    final success = await save(
      name: _nameController.text.trim(),
      serialNumber: _serialController.text.trim(),
      category: _categoryId!,
      condition: _condition,
      description: _descriptionController.text.trim().isEmpty ? null : _descriptionController.text.trim(),
      photos: _photos,
      id: widget.asset?.id,
    );
    if (!mounted) return;
    if (success) {
      showSuccessMessage(
        context: context,
        content: _isEdit ? context.localizations.assetUpdatedSuccessfully : context.localizations.assetCreatedSuccessfully,
      );
      Navigator.of(context).pop(true);
    }
  }

  void _pickFiles(BuildContext context) {
    if (_photos.length >= _maxAssetPhotos) {
      showErrorMessage(context: context, content: context.localizations.fileCountLimit(_maxAssetPhotos));
      return;
    }
    storagePermission(context, () async {
      final picked = await pickFiles(
        context: context,
        allowedExtensions: ['jpeg', 'jpg', 'png', 'webp'],
        allowMultiple: true,
        maxFileSizeMb: _maxAssetPhotoMb,
        maxFilesCount: _maxAssetPhotos,
        currentFileCount: _photos.length,
      );
      if (context.mounted && picked.isNotEmpty) {
        setState(() => _photos.addAll(picked));
      }
    });
  }

  @override
  Widget build(BuildContext context) {
    final l10n = context.localizations;
    final bottomInset = MediaQuery.viewInsetsOf(context).bottom;

    return Padding(
      padding: EdgeInsets.only(bottom: bottomInset),
      child: ConstrainedBox(
        constraints: BoxConstraints(maxHeight: MediaQuery.sizeOf(context).height * 0.92),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Padding(
              padding: const EdgeInsets.fromLTRB(Spacing.large, Spacing.large, Spacing.normal, Spacing.none),
              child: Row(
                children: [
                  Expanded(
                    child: Text(
                      _isEdit ? l10n.editAsset : l10n.addAsset,
                      style: context.textTheme.titleLarge?.copyWith(fontWeight: FontWeight.bold),
                    ),
                  ),
                  const FilterCloseButton(),
                ],
              ),
            ),
            Flexible(
              child: SingleChildScrollView(
                padding: const EdgeInsets.fromLTRB(Spacing.large, Spacing.large, Spacing.large, Spacing.xLarge),
                child: Form(
                  key: _formKey,
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      InputFieldDecoration(
                        labelText: '${l10n.assetName} *',
                        child: CommonTextField(
                          controller: _nameController,
                          hintText: l10n.assetName,
                          validator: (value) {
                            final trimmed = value?.trim() ?? '';
                            if (trimmed.isEmpty) return l10n.assetNameRequired;
                            if (trimmed.length < 2) return l10n.assetNameMinLength;
                            if (trimmed.length > 50) return l10n.assetNameMaxLength;
                            if (!_assetNamePattern.hasMatch(trimmed)) return l10n.assetNameFormat;
                            return null;
                          },
                        ),
                      ),
                      const Gap(Spacing.medium),
                      InputFieldDecoration(
                        labelText: '${l10n.assetSerialNumber} *',
                        child: CommonTextField(
                          controller: _serialController,
                          hintText: l10n.assetSerialNumber,
                          validator: (value) {
                            final trimmed = value?.trim() ?? '';
                            if (trimmed.isEmpty) return l10n.assetSerialRequired;
                            if (trimmed.length < 2) return l10n.assetSerialMinLength;
                            if (trimmed.length > 50) return l10n.assetSerialMaxLength;
                            if (!_assetSerialPattern.hasMatch(trimmed)) return l10n.assetSerialFormat;
                            return null;
                          },
                        ),
                      ),
                      const Gap(Spacing.medium),
                      InputFieldDecoration(
                        labelText: '${l10n.assetCategory} *',
                        child: CustomDropDown<String>(
                          items: _categories.map((item) => item.id).toList(),
                          value: _categoryId,
                          hintText: l10n.assetSelectCategory,
                          itemModel: (val) =>
                              _categories.where((item) => item.id == val).map((item) => item.displayTitle).firstOrNull ??
                              '',
                          onChanged: (value) => setState(() => _categoryId = value),
                          isReadOnly: _loadingCategories,
                          validator: (value) {
                            if (value == null || value.isEmpty) return l10n.assetPleaseSelectCategory;
                            return null;
                          },
                          enableSearch: true,
                        ),
                      ),
                      const Gap(Spacing.medium),
                      InputFieldDecoration(
                        labelText: '${l10n.assetCondition} *',
                        child: CustomDropDown<int>(
                          items: AssetCondition.values.map((item) => item.value).toList(),
                          value: _condition,
                          hintText: l10n.assetCondition,
                          itemModel: (val) => AssetCondition.fromValue(val)?.getLocalizedValue() ?? '',
                          onChanged: (value) {
                            if (value != null) setState(() => _condition = value);
                          },
                        ),
                      ),
                      const Gap(Spacing.medium),
                      InputFieldDecoration(
                        labelText: l10n.assetDescription,
                        child: CommonTextField(
                          controller: _descriptionController,
                          hintText: l10n.assetDescription,
                          keyboardType: TextInputType.multiline,
                          maxLines: 4,
                          textInputAction: TextInputAction.newline,
                          validator: (value) {
                            final trimmed = value?.trim() ?? '';
                            if (trimmed.length > 255) return l10n.assetDescriptionMaxLength;
                            return null;
                          },
                        ),
                      ),
                      const Gap(Spacing.medium),
                      InputFieldDecoration(
                        labelText: l10n.assetPhotos,
                        child: _photos.isNotEmpty
                            ? BuildFileGrid(
                                selectImageList: _photos,
                                showUploadFileButton: _photos.length < _maxAssetPhotos,
                                onRemoveFile: (index) => setState(() => _photos.removeAt(index)),
                                onAddMoreDocuments: () => _pickFiles(context),
                                onDocumentTap: (filePath) => showPenaltyImagePreview(context, filePath),
                              )
                            : _AttachImagePlaceholder(onTap: () => _pickFiles(context)),
                      ),
                    ],
                  ),
                ),
              ),
            ),
            BottomButtonView(
              child: ElevatedButton(
                onPressed: _submit,
                style: ElevatedButtonPrimaryStyle(context),
                child: Text(_isEdit ? l10n.update : l10n.submit),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _AttachImagePlaceholder extends StatelessWidget {
  const _AttachImagePlaceholder({required this.onTap});

  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final cs = context.colorScheme;
    final tt = context.textTheme;
    final l10n = context.localizations;

    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(12),
      child: Container(
        width: double.infinity,
        padding: const EdgeInsets.symmetric(vertical: Spacing.xLarge),
        decoration: BoxDecoration(
          border: Border.all(color: cs.onPrimaryContainer, style: BorderStyle.solid),
          borderRadius: BorderRadius.circular(12),
        ),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            SvgImageFromAsset.square(SvgIcons.icnUploadImage, color: cs.primary, size: 28),
            const Gap(Spacing.small),
            Text(
              l10n.selectFile,
              style: tt.bodyMedium?.copyWith(fontWeight: FontWeight.w600, color: cs.onSurface),
            ),
            const Gap(4),
            Text(l10n.maxFiles(_maxAssetPhotos), style: tt.labelSmall?.copyWith(color: cs.onSurfaceVariant)),
            const Gap(2),
            Text(
              l10n.filesSupported('PNG, JPG, JPEG, WEBP'),
              style: tt.labelSmall?.copyWith(color: cs.onSurfaceVariant, fontSize: 10),
            ),
          ],
        ),
      ),
    );
  }
}
