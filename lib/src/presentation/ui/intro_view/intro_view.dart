import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:flutter_svg/svg.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/localization/generated/l10n.dart';
import 'package:security_saas/src/presentation/components/bottom_button_view.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/intro_view/logic/intro_bloc.dart';
import 'package:security_saas/src/presentation/ui/intro_view/logic/intro_event.dart';
import 'package:security_saas/src/presentation/ui/intro_view/logic/intro_state.dart';

class IntroView extends StatelessWidget {
  const IntroView({super.key});

  @override
  Widget build(BuildContext context) {
    return BlocProvider(create: (context) => IntroBloc()..add(const SetIntroList()), child: const _IntroView());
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
                            child: Opacity(opacity: 0.1, child: SvgPicture.asset(SvgIcons.security, height: 350)),
                          ),
                        ),
                        PageView(
                          physics:
                              state.isSkipped ? const NeverScrollableScrollPhysics() : const ClampingScrollPhysics(),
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
                                  AppLocalizations.of(context).skip,
                                  style: context.theme.textTheme.labelSmall?.copyWith(
                                    color: context.colorScheme.onPrimary,
                                  ),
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
                        color: context.colorScheme.surface,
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
                          Flexible(
                            child: Padding(
                              padding: const EdgeInsets.only(left: Spacing.large, right: Spacing.large),
                              child: Column(
                                children: [
                                  Text(
                                    state.introList[state.pageChange].title,
                                    style:
                                        context.height < 820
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
                                      state.introList[state.pageChange].subtitle,
                                      textAlign: TextAlign.center,
                                      style:
                                          context.height < 820
                                              ? context.theme.textTheme.bodySmall?.copyWith(
                                                color: context.colorScheme.onSurfaceVariant,
                                              )
                                              : context.theme.textTheme.bodyMedium?.copyWith(
                                                color: context.colorScheme.onSurfaceVariant,
                                              ),
                                    ),
                                  ),
                                ],
                              ),
                            ),
                          ),
                          Gap(context.height < 820 ? Spacing.xxLarge : Spacing.xxxLarge),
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
                                state.pageChange == state.introList.length - 1
                                    ? AppLocalizations.of(context).getStarted
                                    : AppLocalizations.of(context).continueLabel,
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
