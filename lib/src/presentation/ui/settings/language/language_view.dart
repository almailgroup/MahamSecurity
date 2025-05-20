import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/appbar.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/settings/language/logic/language_event.dart';
import 'package:security_saas/src/presentation/ui/settings/language/widgets/language_widgets.dart';
import 'package:security_saas/src/utils/log.dart';
import '../../../logic/localization.dart';
import 'logic/language_bloc.dart';

class LanguageScreen extends StatelessWidget {
  const LanguageScreen({super.key});

  @override
  Widget build(BuildContext context) {
    return BlocProvider(
      create: (_) => LanguageBloc(commonRepository: RepositoryProvider.of(context)),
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

  static final _languages = [Language.english, Language.german];

  @override
  Widget build(BuildContext context) {
    final mediaQueryPadding = context.mediaQueryPadding;
    final selectedLang = context.read<LanguageBloc>().state.selectedLanguage;

    return Scrollbar(
      child: CustomScrollView(
        slivers: [
          SliverGap(mediaQueryPadding.top + Spacing.normal),
          SliverToBoxAdapter(
            child: Padding(
              padding: const EdgeInsets.symmetric(horizontal: 16.0, vertical: 8),
              child: Column(
                children: List.generate(_languages.length, (index) {
                  final lang = _languages[index];
                  return Padding(
                    padding: EdgeInsets.only(bottom: index != _languages.length - 1 ? Spacing.small : 0),
                    child: buildLanguageOption(
                      context,
                      title: lang,
                      icon: lang == Language.english ? LanguageIcons.english : LanguageIcons.german,
                      isSelected: selectedLang == lang.languageCode,
                      onTap: () {
                        context.read<LanguageBloc>().add(LanguageSelected(lang.languageCode));
                        context.read<LocalizationBloc>().add(LocalizationUpdated(language: lang));
                      },
                    ),
                  );
                }),
              ),
            ),
          ),
          SliverGap(mediaQueryPadding.bottom + Spacing.normal),
        ],
      ),
    );
  }
}
