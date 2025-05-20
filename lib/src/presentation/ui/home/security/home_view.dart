import 'dart:async';
import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:intl/intl.dart';
import 'package:security_saas/src/localization/generated/l10n.dart';
import 'package:security_saas/src/presentation/components/appbar.dart';
import 'package:security_saas/src/presentation/components/common_circle_icon.dart';
import 'package:security_saas/src/presentation/components/common_divider.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/components/marquee_list.dart';
import 'package:security_saas/src/presentation/logic/main_navigation.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/home/security/logic/home_bloc.dart';
import 'package:security_saas/src/presentation/ui/home/security/logic/home_event.dart';
import 'package:security_saas/src/presentation/ui/home/security/logic/home_state.dart';
import 'package:security_saas/src/presentation/ui/home/security/widgets/widgets.dart';
import 'package:security_saas/src/utils/enum.dart';

class HomeView extends StatelessWidget {
  const HomeView({super.key});

  @override
  Widget build(BuildContext context) {
    return BlocProvider(create: (context) => HomeBloc()..add(const CurrentLocation()), child: const _HomeView());
  }
}

class _HomeView extends StatefulWidget {
  const _HomeView();

  @override
  State<_HomeView> createState() => _HomeViewState();
}

class _HomeViewState extends State<_HomeView> {
  @override
  Widget build(BuildContext context) {
    final colorScheme = context.colorScheme;
    final textTheme = context.theme.textTheme;
    return Scaffold(
      appBar: CustomAppBar(
        centerTitle: false,
        height: kToolbarHeight + Spacing.medium,
        leadingWidget: InkWell(
          splashColor: Colors.transparent,
          highlightColor: Colors.transparent,
          onTap: () => context.push('/home/profile'),
          child: Padding(
            padding: const EdgeInsets.only(
              left: Spacing.large,
              right: Spacing.xMedium,
              top: Spacing.xSmall + 2,
              bottom: Spacing.xSmall + 2,
            ),
            child: CircleAvatar(radius: 34, child: Text('DS', style: TextStyle(color: colorScheme.onPrimary))),
          ),
        ),
        leadingWidth: 74,
        titleWidget: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          mainAxisSize: MainAxisSize.min,
          children: [
            Text('Devang Sabalpara', style: textTheme.titleSmall),
            const Gap(Spacing.xSmall),
            BlocSelector<HomeBloc, HomeState, String>(
              selector: (state) => state.fullAddress,
              builder: (context, fullAddress) {
                if (fullAddress.isNullOrEmpty) {
                  return const SizedBox.shrink();
                }
                return SizedBox(
                  height: 15,
                  child: Marquee(
                    style: textTheme.bodySmall?.copyWith(color: AppColors.greyColor),
                    key: const Key('address'),
                    text: fullAddress,
                    velocity: 20,
                    startAfter: const Duration(milliseconds: 5000),
                    accelerationDuration: const Duration(milliseconds: 3000),
                    blankSpace: 30,
                  ),
                );
              },
            ),
          ],
        ),
        action: [
          const Gap(Spacing.small),
          GestureDetector(
            onTap: () => context.push('/home/sos_screen'),
            child: CommonCircularIcon(icon: SvgIcons.sos, foregroundColor: colorScheme.error, iconSize: 32),
          ),
          const Gap(Spacing.large),
        ],
      ),
      body: BlocBuilder<HomeBloc, HomeState>(
        builder: (context, state) {
          return SingleChildScrollView(
            padding: PaddingValue.large,
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                CommonContainer(
                  child: Stack(
                    alignment: Alignment.topRight,
                    children: [
                      Material(
                        borderRadius: ShapeBorderRadius.xxxLarge,
                        type: MaterialType.transparency,
                        child: InkWell(
                          borderRadius: ShapeBorderRadius.xxxLarge,
                          splashColor: colorScheme.primary.applyOpacity(0.5),
                          splashFactory: InkSplash.splashFactory,
                          highlightColor: colorScheme.primary.applyOpacity(0.5),
                          onTap: () => context.push('/home/attendance-info'),
                          child: SizedBox(
                            height: 25,
                            width: 25,
                            child: SvgImageFromAsset(
                              SvgIcons.icnArrowForward,
                              color: colorScheme.onPrimaryContainer,
                              height: 20,
                              fit: BoxFit.scaleDown,
                            ),
                          ),
                        ),
                      ),
                      Column(
                        crossAxisAlignment: CrossAxisAlignment.center,
                        children: [
                          Container(
                            padding: PaddingValue.medium,
                            decoration: BoxDecoration(
                              border: Border.all(color: AppColors.dividerColor),
                              borderRadius: ShapeBorderRadius.small,
                            ),
                            child: const LiveClock(),
                          ),
                          const Gap(Spacing.medium),
                          Text(
                            DateTime.now().toLocalString('EEEE d, MMM y'),
                            style: textTheme.titleMedium?.copyWith(fontWeight: FontWeight.w500),
                          ),
                          const CommonDivider(paddingSize: Spacing.small),
                          Row(
                            mainAxisAlignment: MainAxisAlignment.spaceBetween,
                            children: [
                              Text(AppLocalizations.of(context).totalHours, style: textTheme.bodyMedium),
                              Text(formatDuration(state.duration.inSeconds), style: textTheme.titleSmall),
                            ],
                          ),
                          const Gap(Spacing.medium),
                          ElevatedButton(
                            onPressed: () {
                              // if (state.isCheckIn) {
                                showCheckInDialog(
                                  context,
                                  onTap: () {
                                    context.pop();
                                    context.read<HomeBloc>().add(const CheckInEvent());
                                  },
                                  isCheckIn: state.isCheckIn,
                                );
                              // } else {}
                            },
                            style: ElevatedButtonPrimaryStyle(
                              context,
                              buttonColor: state.isCheckIn ? colorScheme.error : null,
                            ),
                            child: Text(
                              (state.isCheckIn)
                                  ? AppLocalizations.of(context).checkout
                                  : AppLocalizations.of(context).checkin,
                            ),
                          ),
                        ],
                      ),
                    ],
                  ),
                ),
                const Gap(Spacing.large),
                Row(
                  children: [
                    Expanded(
                      child: GestureDetector(
                        onTap: () {
                          context.read<MainNavigationBloc>().add(
                            const MainNavigationDestinationChanged(MainNavDestination.tasks),
                          );
                        },
                        child: Container(
                          alignment: Alignment.center,
                          padding: PaddingValue.medium,
                          decoration: BoxDecoration(
                            borderRadius: ShapeBorderRadius.small,
                            gradient: LinearGradient(
                              colors: [
                                colorScheme.primary,
                                colorScheme.primary.applyOpacity(0.8),
                                colorScheme.primary.applyOpacity(0.6),
                                colorScheme.primary.applyOpacity(0.5),
                              ],
                              begin: Alignment.topLeft,
                              end: Alignment.bottomRight,
                            ),
                          ),
                          child: Text(
                            AppLocalizations.of(context).tasks,
                            style: textTheme.labelLarge?.copyWith(color: colorScheme.onPrimary),
                          ),
                        ),
                      ),
                    ),
                    const Gap(Spacing.medium),
                    Expanded(
                      child: GestureDetector(
                        onTap: () {
                          context.push('/home/profile/leave');
                        },
                        child: Container(
                          alignment: Alignment.center,
                          padding: PaddingValue.medium,
                          decoration: BoxDecoration(
                            borderRadius: ShapeBorderRadius.small,
                            gradient: LinearGradient(
                              colors: [
                                colorScheme.primary,
                                colorScheme.primary.applyOpacity(0.8),
                                colorScheme.primary.applyOpacity(0.6),
                                colorScheme.primary.applyOpacity(0.5),
                              ],
                              begin: Alignment.topLeft,
                              end: Alignment.bottomRight,
                            ),
                          ),
                          child: Text(
                            AppLocalizations.of(context).applyLeave,
                            style: textTheme.labelLarge?.copyWith(color: colorScheme.onPrimary),
                          ),
                        ),
                      ),
                    ),
                  ],
                ),
                const Gap(Spacing.medium),
                GestureDetector(
                  onTap: () {
                    context.push('/home/profile/visitor-log');
                  },
                  child: Container(
                    alignment: Alignment.center,
                    padding: PaddingValue.medium,
                    decoration: BoxDecoration(
                      borderRadius: ShapeBorderRadius.small,
                      gradient: LinearGradient(
                        colors: [
                          colorScheme.primary,
                          colorScheme.primary.applyOpacity(0.8),
                          colorScheme.primary.applyOpacity(0.6),
                          colorScheme.primary.applyOpacity(0.5),
                        ],
                        begin: Alignment.topLeft,
                        end: Alignment.bottomRight,
                      ),
                    ),
                    child: Text(
                      DrawerOptionEnum.visitor.title,
                      style: textTheme.labelLarge?.copyWith(color: colorScheme.onPrimary),
                    ),
                  ),
                ),
                const Gap(Spacing.medium),
                CommonContainer(
                  title: AppLocalizations.of(context).todayShift,
                  child: Column(
                    children: [
                      Row(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        mainAxisAlignment: MainAxisAlignment.spaceBetween,
                        children: [
                          Expanded(child: Text('Morning Shift :', style: textTheme.bodyMedium)),
                          Expanded(child: Text('8:00 AM to 10:00 AM', style: textTheme.bodyMedium)),
                        ],
                      ),
                      const CommonDivider(paddingSize: Spacing.xSmall),
                      Row(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        mainAxisAlignment: MainAxisAlignment.spaceBetween,
                        children: [
                          Expanded(child: Text('Address :', style: textTheme.bodyMedium)),
                          Expanded(
                            child: Text(
                              'opp. Naginawadi Road, Kasa Nagar, New Pushpakunj Society, Katargam, Surat, Gujarat 395004',
                              style: textTheme.bodyMedium,
                            ),
                          ),
                        ],
                      ),
                    ],
                  ),
                ),
                Gap(context.bottomPadding),
              ],
            ),
          );
        },
      ),
    );
  }
}

class LiveClock extends StatefulWidget {
  const LiveClock({super.key});

  @override
  State<LiveClock> createState() => _LiveClockState();
}

class _LiveClockState extends State<LiveClock> {
  late String _currentTime;
  late Timer _timer;

  @override
  void initState() {
    super.initState();
    _currentTime = _formattedTime();
    _timer = Timer.periodic(const Duration(seconds: 1), (timer) {
      setState(() {
        _currentTime = _formattedTime();
      });
    });
  }

  String _formattedTime() {
    return DateFormat('hh:mm:ss a').format(DateTime.now());
  }

  @override
  void dispose() {
    _timer.cancel();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Text(_currentTime, style: context.theme.textTheme.titleLarge);
  }
}
