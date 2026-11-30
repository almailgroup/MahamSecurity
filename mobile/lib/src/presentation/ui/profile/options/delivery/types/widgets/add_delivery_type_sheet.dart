import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:security_saas/src/data/model/delivery_model.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/delivery/types/logic/delivery_type_list_bloc.dart';

Future<bool?> showAddDeliveryTypeSheet(BuildContext context, {DeliveryTypeModel? type}) {
  return showModalBottomSheet<bool>(
    context: context,
    isScrollControlled: true,
    useSafeArea: true,
    builder: (sheetContext) => _AddDeliveryTypeSheet(parentContext: context, type: type),
  );
}

class _AddDeliveryTypeSheet extends StatefulWidget {
  const _AddDeliveryTypeSheet({required this.parentContext, this.type});

  final BuildContext parentContext;
  final DeliveryTypeModel? type;

  @override
  State<_AddDeliveryTypeSheet> createState() => _AddDeliveryTypeSheetState();
}

final _typeNamePattern = RegExp(r'^(?=.*\p{L})[\p{L}\p{M}\p{N}][\p{L}\p{M}\p{N} ._-]*$', unicode: true);

class _AddDeliveryTypeSheetState extends State<_AddDeliveryTypeSheet> with SingleTickerProviderStateMixin {
  final _titles = <String, String>{};
  late final TabController _tabController;
  late final TextEditingController _titleController;
  late String _currentLangCode;
  String? _errorText;
  bool _submitted = false;

  bool get _isEdit => widget.type != null;

  @override
  void initState() {
    super.initState();
    _currentLangCode = kFormLanguageCodes.first;
    _tabController = TabController(length: kFormLanguageCodes.length, vsync: this);
    for (final code in kFormLanguageCodes) {
      _titles[code] = widget.type?.title[code]?.trim() ?? '';
    }
    _titleController = TextEditingController(text: _titles[_currentLangCode] ?? '');
  }

  @override
  void dispose() {
    _tabController.dispose();
    _titleController.dispose();
    super.dispose();
  }

  String? _validate(AppLocalizations l10n, String lang, String value) {
    final trimmed = value.trim();
    final langName = kLanguageFullNames[lang] ?? lang.toUpperCase();
    if (trimmed.isEmpty) return l10n.deliveryTypeNameRequired(langName);
    if (trimmed.length < 2) return l10n.deliveryTypeNameMin;
    if (trimmed.length > 50) return l10n.deliveryTypeNameMax;
    if (!_typeNamePattern.hasMatch(trimmed)) return l10n.deliveryTypeNameFormat;
    return null;
  }

  void _onLanguageChanged(String langCode) {
    _titles[_currentLangCode] = _titleController.text;
    setState(() {
      _currentLangCode = langCode;
      _titleController.text = _titles[langCode] ?? '';
      _errorText = _submitted ? _validate(context.localizations, langCode, _titleController.text) : null;
    });
  }

  Future<void> _submit() async {
    final l10n = context.localizations;
    _titles[_currentLangCode] = _titleController.text;
    String? invalidLang;
    String? message;
    for (final code in kFormLanguageCodes) {
      final error = _validate(l10n, code, _titles[code] ?? '');
      if (error != null) {
        invalidLang = code;
        message = error;
        break;
      }
    }
    if (invalidLang != null) {
      final index = kFormLanguageCodes.indexOf(invalidLang);
      _tabController.animateTo(index);
      setState(() {
        _submitted = true;
        _currentLangCode = invalidLang!;
        _titleController.text = _titles[invalidLang] ?? '';
        _errorText = message;
      });
      return;
    }

    final bloc = widget.parentContext.read<DeliveryTypeListBloc>();
    final success = await bloc.saveType(title: Map<String, String>.from(_titles), id: widget.type?.id);
    if (!mounted || !success) return;
    showSuccessMessage(context: context, content: l10n.deliveryTypeSaved);
    Navigator.of(context).pop(true);
  }

  @override
  Widget build(BuildContext context) {
    final l10n = context.localizations;
    final bottomInset = MediaQuery.viewInsetsOf(context).bottom;
    final langName = kLanguageFullNames[_currentLangCode] ?? _currentLangCode.toUpperCase();
    final isRtl = textDirectionForLang(_currentLangCode) == TextDirection.rtl;

    return Padding(
      padding: EdgeInsets.only(bottom: bottomInset),
      child: ConstrainedBox(
        constraints: BoxConstraints(maxHeight: MediaQuery.sizeOf(context).height * 0.75),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Flexible(
              child: SingleChildScrollView(
                padding: const EdgeInsets.fromLTRB(Spacing.large, Spacing.large, Spacing.large, Spacing.xLarge),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Text(
                      _isEdit ? l10n.deliveryEditType : l10n.deliveryAddType,
                      style: context.textTheme.titleLarge?.copyWith(fontWeight: FontWeight.bold),
                    ),
                    const Gap(Spacing.large),
                    Text.rich(
                      TextSpan(
                        text: l10n.deliveryTypeName,
                        style: context.textTheme.titleMedium?.copyWith(fontWeight: FontWeight.w600),
                        children: [
                          TextSpan(
                            text: ' *',
                            style: TextStyle(color: context.colorScheme.error),
                          ),
                          TextSpan(
                            text: ' ${l10n.allLanguagesRequiredHint}',
                            style: context.textTheme.bodySmall?.copyWith(color: context.colorScheme.onSurfaceVariant),
                          ),
                        ],
                      ),
                    ),
                    const Gap(Spacing.small),
                    FillTabBar(
                      controller: _tabController,
                      onTap: (index) => _onLanguageChanged(kFormLanguageCodes[index]),
                      tabs: kFormLanguageCodes.map((code) => Tab(text: '${kLanguageTabLabels[code]} *')).toList(),
                    ),
                    const Gap(Spacing.small),
                    Directionality(
                      textDirection: isRtl ? TextDirection.rtl : TextDirection.ltr,
                      child: CommonTextField(
                        controller: _titleController,
                        hintText: l10n.deliveryEnterTypeName(langName),
                        maxLength: 50,
                        textInputAction: TextInputAction.done,
                        textCapitalization: TextCapitalization.sentences,
                        onChanged: (value) {
                          _titles[_currentLangCode] = value;
                          if (!_submitted) return;
                          setState(() => _errorText = _validate(l10n, _currentLangCode, value));
                        },
                        onFieldSubmitted: (_) => _submit(),
                      ),
                    ),
                    if (_errorText != null) ...[
                      const Gap(4),
                      Text(
                        _errorText!,
                        style: context.textTheme.bodySmall?.copyWith(
                          color: context.colorScheme.error,
                          fontWeight: FontWeight.w500,
                        ),
                      ),
                    ],
                  ],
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
