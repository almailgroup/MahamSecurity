import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:security_saas/src/app/routes/routes.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/appbar.dart';
import 'package:security_saas/src/presentation/components/menu_list.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/settings/widgets/settings_widgets.dart';
import 'package:security_saas/src/utils/enum.dart';

import '../../logic/user_profile/user_profile_bloc.dart';
import 'logic/settings_bloc.dart';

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
    final mediaQueryPadding = context.mediaQueryPadding;
    final localizations = context.localizations;
    final userData = context.select<UserProfileBloc, UserData?>((value) => value.state.data);
    final rolePermissionList = context.select<UserProfileBloc, List<String>>((value) => value.state.rolePermissionList);
    UserType? userType = UserType.values.firstWhereOrNull((element) => element.value == userData?.userType);

    final appSettingsWidgets = <Widget>[
      MenuListWidget(
        icon: SvgIcons.language,
        title: localizations.language,
        onTap: () => context.push('${context.currentPath}/language'),
      ),
      /*BlocSelector<SettingsBloc, SettingsState, bool>(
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
      ),*/
    ];

    final helpAndLegalWidgets = <Widget>[
      MenuListWidget(
        icon: SvgIcons.icnCustomerSupport,
        title: localizations.support,
        onTap: () {
          context.push('${context.currentPath}/ticket-list');
        },
      ),
      MenuListWidget(icon: SvgIcons.legal, title: localizations.legal, onTap: () {}),
    ];

    final companyWidgets = <Widget>[
      MenuListWidget(
        key: const ValueKey('company-setting'),
        icon: SvgIcons.icnSetting,
        title: localizations.companySettings,
        onTap: () => context.push('${context.currentPath}/company-settings'),
      ),
      MenuListWidget(
        key: const ValueKey('leave-policy'),
        icon: SvgIcons.icnPrivatePolicy,
        title: localizations.leavePolicy,
        onTap: () => context.push('${context.currentPath}/leave-policy'),
      ),
      MenuListWidget(
        key: const ValueKey('leave-setting'),
        icon: SvgIcons.leave,
        title: localizations.leaveSetting,
        onTap: () => context.push('${context.currentPath}/leave-setting'),
      ),
      MenuListWidget(
        key: const ValueKey('holiday-setting'),
        icon: SvgIcons.icnClock,
        title: localizations.holidaySetting,
        onTap: () => context.push('${context.currentPath}/holiday-setting'),
      ),
      MenuListWidget(
        key: const ValueKey('availability-setting'),
        icon: SvgIcons.calendar,
        title: localizations.availabilitySetting,
        onTap: () => context.push('${context.currentPath}/availability-setting'),
      ),
    ];

    if (userType == UserType.supervisor) {
      final rolePermissions = rolePermissionList;
      final permissionToKeyMap = {
        RolePermissionEnum.availabilitySettingView.key: const ValueKey('availability-setting'),
        RolePermissionEnum.leaveSettingView.key: const ValueKey('leave-setting'),
        RolePermissionEnum.holidaySettingView.key: const ValueKey('holiday-setting'),
        RolePermissionEnum.companySettingView.key: const ValueKey('company-setting'),
        RolePermissionEnum.leavePolicyList.key: const ValueKey('leave-policy'),
      };

      companyWidgets.removeWhere(
        (widget) => permissionToKeyMap.entries.any(
          (entry) => widget.key == entry.value && !rolePermissions.contains(entry.key),
        ),
      );


    }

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
            if (userType == UserType.company || {UserType.supervisor}.contains(userType)) ...[
              const SliverGap(Spacing.normal),
              buildSectionWidget(
                context: context,
                title: localizations.appSettings,
                items: companyWidgets + appSettingsWidgets,
              ),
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
