import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:security_saas/src/data/model/asset_category_model.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/assets/asset_category/logic/asset_category_list_bloc.dart';

Future<bool?> showAddAssetCategorySheet(
  BuildContext context, {
  AssetCategoryModel? category,
}) {
  return showModalBottomSheet<bool>(
    context: context,
    isScrollControlled: true,
    useSafeArea: true,
    builder: (sheetContext) => _AddAssetCategorySheet(
      parentContext: context,
      category: category,
    ),
  );
}

class _AddAssetCategorySheet extends StatefulWidget {
  const _AddAssetCategorySheet({required this.parentContext, this.category});

  final BuildContext parentContext;
  final AssetCategoryModel? category;

  @override
  State<_AddAssetCategorySheet> createState() => _AddAssetCategorySheetState();
}

final _categoryTitlePattern = RegExp(r'^[\p{L}\p{M}\p{N} .\-_]+$', unicode: true);

class _AddAssetCategorySheetState extends State<_AddAssetCategorySheet> {
  final _formKey = GlobalKey<FormState>();
  late final TextEditingController _titleController;

  bool get _isEdit => widget.category != null;

  @override
  void initState() {
    super.initState();
    _titleController = TextEditingController(text: widget.category?.title ?? '');
  }

  @override
  void dispose() {
    _titleController.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    if (!(_formKey.currentState?.validate() ?? false)) return;
    final bloc = widget.parentContext.read<AssetCategoryListBloc>();
    final success = await bloc.saveCategory(
      title: _titleController.text.trim(),
      id: widget.category?.id,
    );
    if (!mounted) return;
    if (success) {
      showSuccessMessage(
        context: context,
        content: _isEdit
            ? context.localizations.assetCategoryUpdatedSuccessfully
            : context.localizations.assetCategoryCreatedSuccessfully,
      );
      Navigator.of(context).pop(true);
    }
  }

  @override
  Widget build(BuildContext context) {
    final l10n = context.localizations;
    final bottomInset = MediaQuery.viewInsetsOf(context).bottom;

    return Padding(
      padding: EdgeInsets.only(bottom: bottomInset),
      child: ConstrainedBox(
        constraints: BoxConstraints(maxHeight: MediaQuery.sizeOf(context).height * 0.6),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Flexible(
              child: SingleChildScrollView(
                padding: const EdgeInsets.fromLTRB(Spacing.large, Spacing.large, Spacing.large, Spacing.xLarge),
                child: Form(
                  key: _formKey,
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      Text(
                        _isEdit ? l10n.editAssetCategory : l10n.addAssetCategory,
                        style: context.textTheme.titleLarge?.copyWith(fontWeight: FontWeight.bold),
                      ),
                      const Gap(Spacing.large),
                      InputFieldDecoration(
                        labelText: '${l10n.assetCategory} *',
                        child: CommonTextField(
                          controller: _titleController,
                          hintText: l10n.enterAssetCategoryName,
                          textInputAction: TextInputAction.done,
                          onFieldSubmitted: (_) => _submit(),
                          validator: (value) {
                            final trimmed = value?.trim() ?? '';
                            if (trimmed.isEmpty) return l10n.assetCategoryNameRequired;
                            if (trimmed.length < 2) return l10n.assetCategoryNameMinLength;
                            if (trimmed.length > 50) return l10n.assetCategoryNameMaxLength;
                            if (!_categoryTitlePattern.hasMatch(trimmed)) {
                              return l10n.assetCategoryNameFormat;
                            }
                            return null;
                          },
                        ),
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
