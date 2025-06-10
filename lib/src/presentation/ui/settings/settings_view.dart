import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:security_saas/src/app/routes/routes.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/appbar.dart';
import 'package:security_saas/src/presentation/components/custom_switch.dart';
import 'package:security_saas/src/presentation/components/menu_list.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/settings/widgets/settings_widgets.dart';
import 'package:security_saas/src/utils/enum.dart';

import '../../logic/user_profile/user_profile_bloc.dart';
import 'logic/settings_bloc.dart';
import 'logic/settings_event.dart';
import 'logic/settings_state.dart';

class SettingsScreen extends StatelessWidget {
  const SettingsScreen({super.key});

  @override
  Widget build(BuildContext context) {
    return BlocProvider(
      create: (context) => SettingsBloc(commonRepository: RepositoryProvider.of(context)),
      child: const _SettingsView(),
    );
  }
}

class _SettingsView extends StatelessWidget {
  const _SettingsView();

  @override
  Widget build(BuildContext context) {
    final ThemeData(:colorScheme) = context.theme;
    final mediaQueryPadding = context.mediaQueryPadding;
    final localizations = context.localizations;
    final userData = context.select<UserProfileBloc, UserData?>((value) => value.state.data);
    UserType? userType = UserType.values.firstWhereOrNull((element) => element.value == userData?.userType);

    final appSettingsWidgets = <Widget>[
      MenuListWidget(
        icon: SvgIcons.language,
        title: localizations.language,
        onTap: () => context.push('${context.currentPath}/language'),
      ),
      BlocSelector<SettingsBloc, SettingsState, bool>(
        selector: (state) => state.notificationStatus,
        builder: (context, notificationStatus) {
          return MenuListWidget(
            icon: SvgIcons.icnNotification,
            title: localizations.notificationScreenTitle,
            isNotification: true,
            onTap:
                () => context.read<SettingsBloc>().add(SettingsNotificationsStatusChanged(status: !notificationStatus)),
            widget: CustomSwitch(
              thumbColor: colorScheme.onPrimary,
              activeTrackColor: colorScheme.primary,
              inactiveTrackColor: colorScheme.onSurface.applyOpacity(0.2),
              onChanged: (value) => context.read<SettingsBloc>().add(SettingsNotificationsStatusChanged(status: value)),
              value: notificationStatus,
            ),
          );
        },
      ),
    ];

    final helpAndLegalWidgets = <Widget>[
      MenuListWidget(icon: SvgIcons.icnCustomerSupport, title: localizations.support, onTap: () {}),
      MenuListWidget(icon: SvgIcons.legal, title: localizations.legal, onTap: () {}),
    ];

    final companyWidgets = <Widget>[
      MenuListWidget(
        icon: SvgIcons.icnPrivatePolicy,
        title: localizations.leavePolicy,
        onTap:
            () => context.push(
              '${context.currentPath}/'
              'leave-policy',
            ),
      ),
      MenuListWidget(
        icon: SvgIcons.leave,
        title: localizations.leaveSetting,
        onTap:
            () => context.push(
              '${context.currentPath}/'
              'leave-setting',
            ),
      ),
      MenuListWidget(
        icon: SvgIcons.icnClock,
        title: localizations.holidaySetting,
        onTap:
            () => context.push(
              '${context.currentPath}/'
              'holiday-setting',
            ),
      ),
      MenuListWidget(
        icon: SvgIcons.calendar,
        title: localizations.availabilitySetting,
        onTap: () => context.push('${context.currentPath}/availability-setting'),
      ),
      BlocSelector<SettingsBloc, SettingsState, bool>(
        selector: (state) => state.notificationStatus,
        builder: (context, notificationStatus) {
          return MenuListWidget(
            icon: SvgIcons.icnNotification,
            title: localizations.notificationScreenTitle,
            isNotification: true,
            onTap:
                () => context.read<SettingsBloc>().add(SettingsNotificationsStatusChanged(status: !notificationStatus)),
            widget: CustomSwitch(
              thumbColor: colorScheme.onPrimary,
              activeTrackColor: colorScheme.primary,
              inactiveTrackColor: colorScheme.onSurface.applyOpacity(0.2),
              onChanged: (value) => context.read<SettingsBloc>().add(SettingsNotificationsStatusChanged(status: value)),
              value: notificationStatus,
            ),
          );
        },
      ),
    ];

    return Scaffold(
      appBar: CustomAppBar(title: context.localizations.settings, showLeading: false),
      body: Scrollbar(
        child: CustomScrollView(
          slivers: [
            if (userType == UserType.guard) ...[
              const SliverGap(Spacing.normal),
              buildSectionWidget(context: context, title: localizations.appSettings, items: appSettingsWidgets),
              const SliverGap(Spacing.large),
              buildSectionWidget(context: context, title: localizations.helpLegal, items: helpAndLegalWidgets),
              SliverGap(mediaQueryPadding.bottom + Spacing.normal),
            ],
            if (userType == UserType.company) ...[
              const SliverGap(Spacing.normal),
              buildSectionWidget(context: context, title: localizations.appSettings, items: companyWidgets),
              const SliverGap(Spacing.large),
              buildSectionWidget(context: context, title: localizations.helpLegal, items: helpAndLegalWidgets),
              SliverGap(mediaQueryPadding.bottom + Spacing.normal),
            ],
          ],
        ),
      ),
    );
  }
}
