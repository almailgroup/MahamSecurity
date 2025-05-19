import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/localization/generated/l10n.dart';
import 'package:security_saas/src/presentation/components/appbar.dart';
import 'package:security_saas/src/presentation/components/common_divider.dart';
import 'package:security_saas/src/presentation/components/menu_list.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/logic/profile_bloc.dart';
import 'package:security_saas/src/presentation/ui/profile/logic/profile_state.dart';
import 'package:security_saas/src/presentation/ui/profile/widgets/profile_widgets.dart';
import 'package:security_saas/src/utils/enum.dart';

import 'logic/profile_event.dart';

class ProfileView extends StatelessWidget {
  const ProfileView({super.key});

  @override
  Widget build(BuildContext context) {
    return BlocProvider(create: (context) => ProfileBloc()..add(SetProfileList()), child: const _ProfileView());
  }
}

class _ProfileView extends StatefulWidget {
  const _ProfileView();

  @override
  State<_ProfileView> createState() => _ProfileViewState();
}

class _ProfileViewState extends State<_ProfileView> {
  @override
  Widget build(BuildContext context) {
    final statusBarHeight = MediaQuery.of(context).padding.top;
    const appBarHeight = kToolbarHeight;
    final profilePosition = (statusBarHeight + appBarHeight) - Spacing.xxxLarge;
    final colorScheme = context.colorScheme;
    final textTheme = context.theme.textTheme;
    return Scaffold(
      extendBodyBehindAppBar: true,
      extendBody: true,
      body: BlocBuilder<ProfileBloc, ProfileState>(
        builder: (context, state) {
          return Stack(
            children: [
              Column(
                children: [
                  Container(
                    decoration: BoxDecoration(
                      borderRadius: const BorderRadius.only(
                        bottomLeft: Radius.circular(20),
                        bottomRight: Radius.circular(20),
                      ),
                      color: colorScheme.surfaceContainerHighest,
                    ),
                    height: statusBarHeight + appBarHeight,

                    child: Align(
                      alignment: Alignment.bottomLeft,
                      child: Padding(
                        padding: const EdgeInsets.only(left: Spacing.xSmall + 2, bottom: Spacing.xSmall + 2),
                        child: BackIcon(onPressed: context.navigator.pop),
                      ),
                    ),
                  ),
                  Expanded(
                    child: SizedBox(
                      width: double.infinity,
                      child: Column(
                        children: [
                          const Gap(Spacing.xxxLarge + Spacing.xxxLarge + Spacing.small),
                          Padding(
                            padding: const EdgeInsets.symmetric(horizontal: Spacing.large),
                            child: Text(
                              'Devang Sabalpara',
                              textAlign: TextAlign.center,
                              style: textTheme.bodyLarge?.copyWith(fontSize: 18),
                            ),
                          ),
                          const Gap(Spacing.xSmall),
                          Text(
                            'devang@gmail.com',
                            textAlign: TextAlign.center,
                            style: textTheme.bodyMedium?.copyWith(color: colorScheme.onSurfaceVariant),
                          ),
                          const Gap(Spacing.normal),
                          IntrinsicWidth(
                            child: MaterialButton(
                              shape: const RoundedRectangleBorder(
                                borderRadius: BorderRadius.all(Radius.circular(Spacing.normal)),
                              ),
                              color: colorScheme.primary,
                              onPressed: () => context.push('/home/profile/edit-profile'),
                              padding: const EdgeInsets.symmetric(horizontal: Spacing.normal, vertical: Spacing.small),
                              child: Text(
                                AppLocalizations.of(context).editProfile,
                                style: textTheme.bodyMedium?.copyWith(fontSize: 14, color: colorScheme.onPrimary),
                              ),
                            ),
                          ),
                          const Gap(Spacing.xxLarge),
                          Expanded(
                            child: ListView.separated(
                              padding: EdgeInsets.zero.copyWith(bottom: Spacing.medium),
                              shrinkWrap: true,
                              itemCount: state.drawerOptionsList.length,
                              itemBuilder: (context, index) {
                                return MenuListWidget(
                                  icon: state.drawerOptionsList[index].icon,
                                  title: state.drawerOptionsList[index].title,
                                  onTap: () {
                                    final option = state.drawerOptionsList[index];
                                    switch (option) {
                                      case DrawerOptionEnum.attendance:
                                        context.push('/home/profile/attendance');
                                        break;
                                      case DrawerOptionEnum.leave:
                                        context.push('/home/profile/leave');
                                        break;
                                      case DrawerOptionEnum.visitor:
                                        context.push('/home/profile/visitor-log');
                                        break;
                                      case DrawerOptionEnum.sos:
                                        context.push('/home/profile/sos_screen');
                                        break;
                                      case DrawerOptionEnum.instruction:
                                        context.push('/home/profile/instruction');
                                        break;
                                      case DrawerOptionEnum.payroll:
                                        context.push('/home/profile/payroll');
                                        break;
                                      case DrawerOptionEnum.mark:
                                        context.push('/home/profile/mark-or-note');
                                        break;
                                      // case DrawerOptionEnum.penalties:
                                      //   break;
                                      case DrawerOptionEnum.shift:
                                        context.push('/home/profile/shift');
                                        break;
                                      case DrawerOptionEnum.logOut:
                                        logout(
                                          context,
                                          onTap: () {
                                            if (context.mounted) {
                                              RepositoryProvider.of<CommonRepository>(context).logout();
                                              context.go('/login');
                                            }
                                          },
                                        );
                                        break;
                                    }
                                  },
                                );
                              },
                              separatorBuilder: (context, index) => const CommonDivider(paddingSize: Spacing.medium),
                            ),
                          ),
                          Gap(context.bottomPadding),
                        ],
                      ),
                    ),
                  ),
                ],
              ),
              Positioned(
                top: profilePosition,
                left: 0,
                right: 0,
                child: Center(
                  child: Stack(
                    alignment: Alignment.center,
                    children: [
                      // Container(
                      //   decoration: BoxDecoration(
                      //     shape: BoxShape.circle,
                      //     color: colorScheme.surface,
                      //     boxShadow: [
                      //       BoxShadow(
                      //         color: colorScheme.onSurface.applyOpacity(0.1),
                      //         spreadRadius: 0.6,
                      //         blurRadius: 10,
                      //         offset: const Offset(0, 10),
                      //       ),
                      //     ],
                      //   ),
                      //   height: 104,
                      //   width: 104,
                      //   child: Transform.rotate(
                      //     angle: 2.15,
                      //     child: TweenAnimationBuilder<double>(
                      //       duration: const Duration(milliseconds: 2500),
                      //       curve: Curves.easeInOut,
                      //       tween: Tween<double>(begin: 0, end: state.progressValue / 100),
                      //       builder:
                      //           (context, value, _) => CircularProgressIndicator(
                      //             strokeCap: StrokeCap.round,
                      //             value: value,
                      //             color: colorScheme.primary,
                      //           ),
                      //     ),
                      //   ),
                      // ),
                      // Padding(
                      //   padding: PaddingValue.xMedium,
                      //   child: ClipOval(
                      //     child: Container(
                      //       height: 90,
                      //       width: 90,
                      //       decoration: BoxDecoration(
                      //         borderRadius: BorderRadius.circular(20),
                      //         color: colorScheme.primary,
                      //       ),
                      //       child: Center(
                      //         child: Text(
                      //           'DS',
                      //           style: textTheme.headlineMedium?.copyWith(color: colorScheme.onPrimary),
                      //         ),
                      //       ),
                      //     ),
                      //   ),
                      // ),
                      Padding(
                        padding: PaddingValue.xMedium,
                        child: ClipPath(
                          clipper: ShieldClipper(),
                          child: Container(
                            height: 90,
                            width: 90,
                            decoration: BoxDecoration(
                              borderRadius: BorderRadius.circular(20),
                              color: colorScheme.primary,
                            ),
                            child: Center(
                              child: Text(
                                'DS',
                                style: textTheme.headlineMedium?.copyWith(color: colorScheme.onPrimary),
                              ),
                            ),
                          ),
                        ),
                      ),
                    ],
                  ),
                ),
              ),
            ],
          );
        },
      ),
    );
  }
}
