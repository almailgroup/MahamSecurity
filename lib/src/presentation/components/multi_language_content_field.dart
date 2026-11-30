import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_quill/flutter_quill.dart' as quill;
import 'package:gap/gap.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/common_input_field.dart';
import 'package:security_saas/src/presentation/components/common_quill_editor.dart';
import 'package:security_saas/src/presentation/components/tab_bar.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';

// ---------------------------------------------------------------------------
// Language constants shared across all multi-language forms.
// ---------------------------------------------------------------------------

/// Supported language codes (lowercase) for all forms.
const List<String> kFormLanguageCodes = ['en', 'ar', 'hi', 'ur'];

/// Display labels shown on the tab bar for each language code.
const Map<String, String> kLanguageTabLabels = {
  'en': 'EN',
  'ar': 'AR',
  'hi': 'HI',
  'ur': 'UR',
};

/// Full language names used in hints/error messages.
const Map<String, String> kLanguageFullNames = {
  'en': 'English',
  'ar': 'Arabic',
  'hi': 'Hindi',
  'ur': 'Urdu',
};

/// Returns [TextDirection.rtl] for Arabic and Urdu, [TextDirection.ltr] for all others.
TextDirection textDirectionForLang(String langCode) =>
    (langCode == 'ar' || langCode == 'ur') ? TextDirection.rtl : TextDirection.ltr;

// ---------------------------------------------------------------------------
// MultiLanguageContentField
//
// Renders Title + Description for 4 languages with 2 INDEPENDENT TabBars.
//
// ✅ Title tab and Description tab are COMPLETELY INDEPENDENT:
//    Switching language in Title does NOT affect Description, and vice versa.
//
// TWO description modes:
//   • Quill mode  (quillControllers != null) — rich-text editor
//   • Plain mode  (plainTextDescController != null) — plain CommonTextField
//
// AR & UR automatically use TextDirection.rtl.
// ---------------------------------------------------------------------------

class MultiLanguageContentField extends StatelessWidget {
  const MultiLanguageContentField({
    super.key,
    // ── Title ──────────────────────────────────────────────────────────────
    required this.titleTabController,
    required this.titleController,
    required this.currentTitleLangCode,
    required this.onTitleLanguageChanged,
    required this.onTitleChanged,
    // ── Description ────────────────────────────────────────────────────────
    required this.descTabController,
    required this.currentDescLangCode,
    required this.onDescLanguageChanged,
    // Quill mode
    this.quillControllers,
    // Plain-text mode
    this.plainTextDescController,
    this.onDescriptionChanged,
    this.maxDescLines = 4,
    this.maxDescLength,
    // Focus nodes
    this.titleFocusNode,
    this.descFocusNode,
    // Validation
    this.titleErrorText,
    this.descErrorText,
    this.titleHasError = false,
    this.descHasError = false,
    // Labels
    this.titleLabel,
    this.descriptionLabel,
    this.showHeaderHint = true,
    this.shareLanguageTabs = false,
  }) : assert(
          quillControllers != null || plainTextDescController != null,
          'Provide either quillControllers (Quill mode) or plainTextDescController (plain-text mode).',
        );

  // ── Title section ─────────────────────────────────────────────────────────
  final TabController titleTabController;
  final TextEditingController titleController;
  final String currentTitleLangCode;

  /// Called with new language code when user taps a title tab.
  final ValueChanged<String> onTitleLanguageChanged;

  /// Called when the title text changes.
  final ValueChanged<String> onTitleChanged;

  // ── Description section ───────────────────────────────────────────────────
  final TabController descTabController;
  final String currentDescLangCode;

  /// Called with new language code when user taps a description tab.
  final ValueChanged<String> onDescLanguageChanged;

  // Quill mode
  final Map<String, quill.QuillController>? quillControllers;

  // Plain-text mode
  final TextEditingController? plainTextDescController;
  final void Function(String langCode, String value)? onDescriptionChanged;
  final int maxDescLines;
  final int? maxDescLength;

  // ── Focus ──────────────────────────────────────────────────────────────────
  final FocusNode? titleFocusNode;
  final FocusNode? descFocusNode;

  // ── Validation ─────────────────────────────────────────────────────────────
  final String? titleErrorText;
  final String? descErrorText;
  final bool titleHasError;
  final bool descHasError;

  // ── Labels ─────────────────────────────────────────────────────────────────
  final String? titleLabel;
  final String? descriptionLabel;
  final bool showHeaderHint;

  /// One language tab switches both title and description, matching the web form.
  final bool shareLanguageTabs;

  // ── helpers ────────────────────────────────────────────────────────────────

  List<Tab> _buildTabs() => kFormLanguageCodes
      .map((code) => Tab(text: '${kLanguageTabLabels[code]!} *'))
      .toList();

  // ── build ──────────────────────────────────────────────────────────────────

  @override
  Widget build(BuildContext context) {
    final l10n = context.localizations;
    final textTheme = context.textTheme;
    final colorScheme = context.colorScheme;

    final isTitleRtl = textDirectionForLang(currentTitleLangCode) == TextDirection.rtl;
    final isDescRtl = textDirectionForLang(currentDescLangCode) == TextDirection.rtl;

    final titleLangName = kLanguageFullNames[currentTitleLangCode] ?? currentTitleLangCode.toUpperCase();
    final descLangName = kLanguageFullNames[currentDescLangCode] ?? currentDescLangCode.toUpperCase();

    final tabs = _buildTabs();

    if (shareLanguageTabs) {
      return Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          _LangSectionHeader(
            label: l10n.contentByLanguage,
            hint: showHeaderHint ? l10n.allLanguagesRequiredHint : null,
            colorScheme: colorScheme,
            textTheme: textTheme,
          ),
          const Gap(Spacing.small),
          FillTabBar(
            controller: titleTabController,
            onTap: (index) => onTitleLanguageChanged(kFormLanguageCodes[index]),
            tabs: tabs,
          ),
          const Gap(Spacing.medium),
          _LangSectionHeader(
            label: titleLabel ?? l10n.title,
            colorScheme: colorScheme,
            textTheme: textTheme,
          ),
          const Gap(Spacing.small),
          Directionality(
            textDirection: isTitleRtl ? TextDirection.rtl : TextDirection.ltr,
            child: CommonTextField(
              controller: titleController,
              focusNode: titleFocusNode,
              hintText: l10n.enterTitleParam(titleLangName),
              onChanged: onTitleChanged,
              textCapitalization: TextCapitalization.sentences,
            ),
          ),
          if (titleHasError && titleErrorText != null) ...[
            const Gap(4),
            Text(
              titleErrorText!,
              style: textTheme.bodySmall?.copyWith(
                color: colorScheme.error,
                fontWeight: FontWeight.w500,
              ),
            ),
          ],
          const Gap(Spacing.medium),
          _LangSectionHeader(
            label: descriptionLabel ?? l10n.description,
            colorScheme: colorScheme,
            textTheme: textTheme,
          ),
          const Gap(Spacing.small),
          if (quillControllers != null)
            Directionality(
              textDirection: isDescRtl ? TextDirection.rtl : TextDirection.ltr,
              child: CommonQuillEditor(
                key: ValueKey(currentDescLangCode),
                controller: quillControllers![currentDescLangCode]!,
                focusNode: descFocusNode,
                placeholder: l10n.enterDescriptionParam(descLangName),
                hasError: descHasError,
                errorText: descErrorText,
              ),
            )
          else
            Directionality(
              textDirection: isDescRtl ? TextDirection.rtl : TextDirection.ltr,
              child: CommonTextField(
                key: ValueKey(currentDescLangCode),
                controller: plainTextDescController!,
                focusNode: descFocusNode,
                maxLines: maxDescLines,
                maxLength: maxDescLength,
                inputFormatters: maxDescLength != null
                    ? [LengthLimitingTextInputFormatter(maxDescLength)]
                    : null,
                hintText: l10n.enterDescriptionParam(descLangName),
                onChanged: (value) => onDescriptionChanged?.call(currentDescLangCode, value),
                errorText: descHasError ? descErrorText : null,
              ),
            ),
        ],
      );
    }

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        // ── TITLE SECTION ──────────────────────────────────────────────────
        _LangSectionHeader(
          label: titleLabel ?? l10n.title,
          hint: showHeaderHint ? l10n.allLanguagesRequiredHint : null,
          colorScheme: colorScheme,
          textTheme: textTheme,
        ),
        const Gap(Spacing.small),
        // Independent title TabBar — does NOT affect description
        FillTabBar(
          controller: titleTabController,
          onTap: (index) => onTitleLanguageChanged(kFormLanguageCodes[index]),
          tabs: tabs,
        ),
        const Gap(Spacing.small),
        Directionality(
          textDirection: isTitleRtl ? TextDirection.rtl : TextDirection.ltr,
          child: CommonTextField(
            controller: titleController,
            focusNode: titleFocusNode,
            hintText: l10n.enterTitleParam(titleLangName),
            onChanged: onTitleChanged,
            textCapitalization: TextCapitalization.sentences,
          ),
        ),
        if (titleHasError && titleErrorText != null) ...[
          const Gap(4),
          Text(
            titleErrorText!,
            style: textTheme.bodySmall?.copyWith(
              color: colorScheme.error,
              fontWeight: FontWeight.w500,
            ),
          ),
        ],

        const Gap(Spacing.medium),

        // ── DESCRIPTION SECTION ────────────────────────────────────────────
        _LangSectionHeader(
          label: descriptionLabel ?? l10n.description,
          hint: showHeaderHint ? l10n.allLanguagesRequiredHint : null,
          colorScheme: colorScheme,
          textTheme: textTheme,
        ),
        const Gap(Spacing.small),
        // Independent description TabBar — does NOT affect title
        FillTabBar(
          controller: descTabController,
          onTap: (index) => onDescLanguageChanged(kFormLanguageCodes[index]),
          tabs: tabs,
        ),
        const Gap(Spacing.small),

        // Quill mode
        if (quillControllers != null)
          Directionality(
            textDirection: isDescRtl ? TextDirection.rtl : TextDirection.ltr,
            child: CommonQuillEditor(
              key: ValueKey(currentDescLangCode),
              controller: quillControllers![currentDescLangCode]!,
              focusNode: descFocusNode,
              placeholder: l10n.enterDescriptionParam(descLangName),
              hasError: descHasError,
              errorText: descErrorText,
            ),
          )
        // Plain-text mode
        else
          Directionality(
            textDirection: isDescRtl ? TextDirection.rtl : TextDirection.ltr,
            child: CommonTextField(
              key: ValueKey(currentDescLangCode),
              controller: plainTextDescController!,
              focusNode: descFocusNode,
              maxLines: maxDescLines,
              maxLength: maxDescLength,
              inputFormatters: maxDescLength != null
                  ? [LengthLimitingTextInputFormatter(maxDescLength)]
                  : null,
              hintText: l10n.enterDescriptionParam(descLangName),
              onChanged: (value) => onDescriptionChanged?.call(currentDescLangCode, value),
              errorText: descHasError ? descErrorText : null,
            ),
          ),
      ],
    );
  }
}

// ---------------------------------------------------------------------------
// _LangSectionHeader — label + required star + optional hint
// ---------------------------------------------------------------------------

class _LangSectionHeader extends StatelessWidget {
  const _LangSectionHeader({
    required this.label,
    this.hint,
    required this.colorScheme,
    required this.textTheme,
  });

  final String label;
  final String? hint;
  final ColorScheme colorScheme;
  final TextTheme textTheme;

  @override
  Widget build(BuildContext context) {
    return Wrap(
      crossAxisAlignment: WrapCrossAlignment.center,
      children: [
        Text(label, style: textTheme.bodyMedium?.copyWith(fontWeight: FontWeight.w600)),
        Text(
          ' * ',
          style: textTheme.bodyMedium?.copyWith(
            color: colorScheme.error,
            fontWeight: FontWeight.bold,
          ),
        ),
        if (hint != null)
          Text(
            hint!.startsWith('(') ? hint! : '($hint)',
            style: textTheme.bodySmall?.copyWith(
              color: colorScheme.onSurface.withValues(alpha: 0.6),
            ),
          ),
      ],
    );
  }
}
