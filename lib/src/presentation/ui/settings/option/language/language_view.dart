import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/appbar.dart';
import 'package:security_saas/src/presentation/presentation.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/settings/option/language/logic/language_event.dart';
import 'package:security_saas/src/presentation/ui/settings/option/language/widgets/language_widgets.dart';

import 'logic/language_bloc.dart';
import 'logic/language_state.dart';

class LanguageScreen extends StatelessWidget {
  const LanguageScreen({super.key});

  @override
  Widget build(BuildContext context) {
    return BlocProvider(
      create: (_) =>
          LanguageBloc(commonRepository: RepositoryProvider.of(context), userRepository: RepositoryProvider.of(context)),
      child: Scaffold(
        extendBodyBehindAppBar: true,
        appBar: CustomAppBar(title: context.localizations.changeLanguage),
        body: const _LanguageView(),
      ),
    );
  }
}

class _LanguageView extends StatelessWidget {
  const _LanguageView();

  static final _languages = [Language.english, Language.arabic, Language.hindi, Language.urdu];

  String _languageIcon(Language lang) {
    return switch (lang) {
      Language.urdu => LanguageIcons.pak,
      Language.hindi => LanguageIcons.india,
      Language.english => LanguageIcons.english,
      Language.arabic => LanguageIcons.uae,
    };
  }

  @override
  Widget build(BuildContext context) {
    final mediaQueryPadding = context.mediaQueryPadding;

    return Scrollbar(
      child: CustomScrollView(
        slivers: [
          SliverGap(mediaQueryPadding.top + Spacing.normal),
          SliverToBoxAdapter(
            child: Padding(
              padding: const EdgeInsets.symmetric(horizontal: 16.0, vertical: 8),
              child: BlocSelector<LanguageBloc, LanguageState, String>(
                selector: (state) => state.selectedLanguage,
                builder: (context, selectedLang) {
                  return RadioGroup<String>(
                    groupValue: selectedLang,
                    onChanged: (languageCode) {
                      if (languageCode == null || languageCode == selectedLang) return;

                      final lang = _languages.firstWhere((l) => l.languageCode == languageCode);
                      context.read<LanguageBloc>().add(LanguageSelected(languageCode));
                      context.read<LocalizationBloc>().add(LocalizationUpdated(language: lang));
                    },
                    child: Column(
                      children: List.generate(_languages.length, (index) {
                        final lang = _languages[index];
                        return Padding(
                          padding: EdgeInsets.only(bottom: index != _languages.length - 1 ? Spacing.small : 0),
                          child: buildLanguageOption(
                            context,
                            language: lang,
                            icon: _languageIcon(lang),
                          ),
                        );
                      }),
                    ),
                  );
                },
              ),
            ),
          ),
          SliverGap(mediaQueryPadding.bottom + Spacing.normal),
        ],
      ),
    );
  }
}
