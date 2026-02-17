import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:flutter_svg/svg.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/logic/localization.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/intro_view/logic/intro_bloc.dart';
import 'package:security_saas/src/presentation/ui/intro_view/logic/intro_event.dart';
import 'package:security_saas/src/presentation/ui/intro_view/logic/intro_state.dart';

class IntroView extends StatelessWidget {
  const IntroView({super.key});

  @override
  Widget build(BuildContext context) {
    final commonRepo = RepositoryProvider.of<CommonRepository>(context);
    return BlocProvider(
      create: (context) {
        return IntroBloc(const IntroState())
          ..add(SetIntroList(context))
          ..add(LanguageChanged(commonRepo.getLanguageCode() == 'ar' ? 'arabic' : 'english'));
      },
      child: const _IntroView(),
    );
  }
}

class _IntroView extends StatefulWidget {
  const _IntroView();

  @override
  State<_IntroView> createState() => _IntroViewState();
}

class _IntroViewState extends State<_IntroView> {
  final PageController _imagePageController = PageController();

  @override
  Widget build(BuildContext context) {
    final colorScheme = context.colorScheme;
    final l10n = context.localizations;
    return BlocBuilder<IntroBloc, IntroState>(
      builder: (context, state) {
        if (state.introList.isEmpty) {
          return const Center(child: CircularProgressIndicator());
        }
        return Scaffold(
          backgroundColor: context.colorScheme.primary,
          body: SafeArea(
            bottom: false,
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                Expanded(
                  child: Container(
                    color: context.colorScheme.primary,
                    height: context.height / 3,
                    child: Stack(
                      clipBehavior: Clip.none,
                      children: [
                        Padding(
                          padding: const EdgeInsets.only(top: Spacing.large),
                          child: Align(
                            alignment: Alignment.center,
                            child: Opacity(opacity: 0.1, child: SvgPicture.asset(SvgIcons.icnSecurity, height: 350)),
                          ),
                        ),
                        PageView(
                          physics: state.isSkipped
                              ? const NeverScrollableScrollPhysics()
                              : const ClampingScrollPhysics(),
                          onPageChanged: (value) {
                            context.read<IntroBloc>().add(PageChanged(value));
                            _imagePageController.animateToPage(
                              value,
                              duration: const Duration(milliseconds: 500),
                              curve: Curves.ease,
                            );
                          },
                          controller: _imagePageController,
                          children: List.generate(state.introList.length, (index) {
                            return TweenAnimationBuilder(
                              duration: const Duration(milliseconds: 800),
                              tween: Tween<double>(begin: 0.0, end: 1.0),
                              builder: (context, value, child) {
                                return Opacity(
                                  opacity: value,
                                  child: Align(
                                    alignment: Alignment.bottomCenter,
                                    child: ImageFromAsset(state.introList[index].bgImage, height: 320),
                                  ),
                                );
                              },
                            );
                          }),
                        ),
                        if (state.pageChange != 2)
                          Align(
                            alignment: Alignment.topRight,
                            child: Padding(
                              padding: const EdgeInsets.only(right: Spacing.medium),
                              child: TextButton(
                                onPressed: () {
                                  context.read<IntroBloc>().add(const SkippedPressed());
                                  RepositoryProvider.of<CommonRepository>(context).introCompleted();
                                  context.go('/login');
                                },
                                style: TextButton.styleFrom(
                                  side: BorderSide(color: context.colorScheme.onPrimary, width: 1.5),
                                  shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(160.0)),
                                  minimumSize: const Size(60, 34),
                                ),
                                child: Text(
                                  l10n.skip,
                                  style: context.theme.textTheme.labelSmall?.copyWith(
                                    color: context.colorScheme.onPrimary,
                                  ),
                                ),
                              ),
                            ),
                          ),
                        Align(
                          alignment: Alignment.topLeft,
                          child: PopupMenuButton(
                            style: const ButtonStyle(
                              visualDensity: VisualDensity.compact,
                              tapTargetSize: MaterialTapTargetSize.shrinkWrap,
                            ),
                            tooltip: l10n.close,
                            offset: const Offset(1, 10),
                            menuPadding: EdgeInsets.zero,
                            position: PopupMenuPosition.under,
                            padding: const EdgeInsetsGeometry.only(left: Spacing.medium, top: Spacing.normal),
                            itemBuilder: (context) {
                              return <PopupMenuItem<String>>[
                                PopupMenuItem<String>(
                                  padding: const EdgeInsets.symmetric(
                                    horizontal: Spacing.medium,
                                    vertical: Spacing.none,
                                  ),
                                  height: 30,
                                  value: 'english',
                                  child: Row(
                                    mainAxisSize: MainAxisSize.min,
                                    children: [
                                      Text(
                                        'English',
                                        textAlign: TextAlign.start,
                                        style: context.textTheme.bodyMedium?.copyWith(
                                          color: state.languageName == 'english'
                                              ? context.colorScheme.primary
                                              : context.colorScheme.outline,
                                          fontWeight: FontWeight.w600,
                                        ),
                                      ),
                                    ],
                                  ),
                                ),
                                PopupMenuItem<String>(
                                  padding: const EdgeInsets.symmetric(
                                    horizontal: Spacing.medium,
                                    vertical: Spacing.none,
                                  ),
                                  height: 30,
                                  value: 'arabic',
                                  child: Row(
                                    mainAxisSize: MainAxisSize.min,
                                    children: [
                                      Text(
                                        'Arabic',
                                        textAlign: TextAlign.start,
                                        style: context.textTheme.bodyMedium?.copyWith(
                                          color: state.languageName == 'arabic'
                                              ? context.colorScheme.primary
                                              : context.colorScheme.outline,
                                          fontWeight: FontWeight.w600,
                                        ),
                                      ),
                                    ],
                                  ),
                                ),
                              ];
                            },
                            onSelected: (value) {
                              if (value == 'english') {
                                context.read<LocalizationBloc>().add(
                                  const LocalizationUpdated(language: Language.english),
                                );
                              } else {
                                context.read<LocalizationBloc>().add(
                                  const LocalizationUpdated(language: Language.arabic),
                                );
                              }
                              context.read<IntroBloc>().add(SetIntroList(context));
                              context.read<IntroBloc>().add(LanguageChanged(value));
                            },
                            icon: Padding(
                              padding: const EdgeInsetsGeometry.only(top: Spacing.small, left: Spacing.none),
                              child: Row(
                                mainAxisSize: MainAxisSize.min,
                                spacing: Spacing.xSmall,
                                children: [
                                  Icon(Icons.language, color: colorScheme.onPrimary, size: 18),
                                  Text(
                                    state.languageName?.capitalize ?? '',
                                    style: context.textTheme.bodyMedium?.copyWith(color: colorScheme.onPrimary),
                                  ),
                                ],
                              ),
                            ),
                          ),
                        ),
                      ],
                    ),
                  ),
                ),
                Stack(
                  children: [
                    Container(
                      decoration: BoxDecoration(
                        color: context.colorScheme.surfaceContainerHighest,
                        borderRadius: const BorderRadius.only(
                          topLeft: Radius.circular(Spacing.large),
                          topRight: Radius.circular(Spacing.large),
                        ),
                      ),
                      height: context.height / 2.5,
                      width: context.width,
                      child: Column(
                        mainAxisSize: MainAxisSize.min,
                        mainAxisAlignment: MainAxisAlignment.start,
                        children: [
                          Gap(context.height < 820 ? Spacing.xxLarge : Spacing.xxxLarge),
                          BlocSelector<IntroBloc, IntroState, List<IntroModel>>(
                            selector: (state) => state.introList,
                            builder: (context, introList) {
                              final localizedList = [
                                IntroModel(
                                  title: l10n.yourSmartSecurityCompanion,
                                  subtitle: AppLocalizations.of(
                                    context,
                                  ).stayConnectedOrganizedAndInControlWithPowerfulToolsDesigned,
                                  bgImage: AppImages.intro1,
                                ),
                                IntroModel(
                                  title: l10n.trackManageYourDuty,
                                  subtitle: AppLocalizations.of(
                                    context,
                                  ).clockInAndOutWithPrecisionManageYourDailyShifts,
                                  bgImage: AppImages.intro2,
                                ),
                                IntroModel(
                                  title: l10n.secureEveryEntry,
                                  subtitle: AppLocalizations.of(
                                    context,
                                  ).logAndMonitorVisitorCheckinsDigitallyKeepDetailedRecordsWith,
                                  bgImage: AppImages.intro3,
                                ),
                              ];
                              return Flexible(
                                child: Padding(
                                  padding: const EdgeInsets.only(left: Spacing.large, right: Spacing.large),
                                  child: Column(
                                    children: [
                                      Text(
                                        localizedList[state.pageChange].title,
                                        style: context.height < 820
                                            ? context.theme.textTheme.headlineSmall?.copyWith(
                                                color: context.colorScheme.onSurface,
                                              )
                                            : context.theme.textTheme.headlineMedium?.copyWith(
                                                color: context.colorScheme.onSurface,
                                              ),
                                        textAlign: TextAlign.center,
                                      ),
                                      const Gap(Spacing.large),
                                      Flexible(
                                        child: Text(
                                          localizedList[state.pageChange].subtitle,
                                          textAlign: TextAlign.center,
                                          style: context.height < 820
                                              ? context.theme.textTheme.bodySmall?.copyWith(
                                                  color: context.colorScheme.onSurface,
                                                )
                                              : context.theme.textTheme.bodyMedium?.copyWith(
                                                  color: context.colorScheme.onSurface,
                                                ),
                                        ),
                                      ),
                                    ],
                                  ),
                                ),
                              );
                            },
                          ),
                          ListenableBuilder(
                            listenable: _imagePageController,
                            builder: (context, child) {
                              return DotsIndicator(
                                height: Spacing.small,
                                width: Spacing.small,
                                gap: Spacing.small,
                                selectedWidth: Spacing.large,
                                unselectedColor: AppColors.bottomUnselectedIcon,
                                color: colorScheme.primary,
                                itemCount: state.introList.length,
                                selectedIndex: state.pageChange,
                              );
                            },
                          ),
                          const Gap(Spacing.xLarge),
                          BottomButtonView(
                            child: MaterialButton(
                              shape: const RoundedRectangleBorder(
                                borderRadius: BorderRadius.all(Radius.circular(Spacing.medium)),
                              ),
                              minWidth: 600,
                              height: 50,
                              color: context.colorScheme.primary,
                              child: Text(
                                state.pageChange == state.introList.length - 1 ? l10n.getStarted : l10n.continueLabel,
                                style: context.theme.textTheme.bodyLarge?.copyWith(
                                  color: colorScheme.onPrimary,
                                  fontWeight: FontWeight.w500,
                                ),
                              ),
                              onPressed: () {
                                if (state.pageChange < state.introList.length - 1) {
                                  _imagePageController.nextPage(
                                    duration: const Duration(milliseconds: 300),
                                    curve: Curves.easeIn,
                                  );
                                } else {
                                  RepositoryProvider.of<CommonRepository>(context).introCompleted();
                                  context.go('/login');
                                }
                              },
                            ),
                          ),
                        ],
                      ),
                    ),
                  ],
                ),
              ],
            ),
          ),
        );
      },
    );
  }
}
