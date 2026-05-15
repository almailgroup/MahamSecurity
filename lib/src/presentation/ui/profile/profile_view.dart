import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:security_saas/src/app/routes/routes.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/components/menu_list.dart';
import 'package:security_saas/src/presentation/presentation.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/logic/profile_bloc.dart';
import 'package:security_saas/src/presentation/ui/profile/logic/profile_state.dart';
import 'package:security_saas/src/presentation/ui/profile/options/edit_profile/widgets/widgets.dart';
import 'package:security_saas/src/presentation/ui/profile/widgets/profile_widgets.dart';
import 'package:security_saas/src/utils/enum.dart';
import 'package:security_saas/src/utils/loading_dialog_handler.dart';

import 'logic/profile_event.dart';

enum DrawerOptionEnum {
  attendance('Attendance', SvgIcons.icnCalendar),
  leave('Leave', SvgIcons.icnLeave),
  visitor('Visitor Log', SvgIcons.icnVisitorLog),
  sos('SOS', SvgIcons.icnSos),
  instruction('Instruction', SvgIcons.icnInstruction),
  payroll('Payroll', SvgIcons.icnPay),
  payslips('Payslips', SvgIcons.icnPay),
  mark('Mark or Note', SvgIcons.icnNote),
  shift('Shift', SvgIcons.icnShift),
  logOut('Logout', SvgIcons.icnLogout),
  guard('Guard', SvgIcons.icnMultiPerson),
  shifting('Shifting', SvgIcons.icnShift),
  assignGuard('Assign Guard (Scheduling)', SvgIcons.icnMultiPerson),
  site('Site', SvgIcons.icnSite),
  guardType('Guard Type', SvgIcons.icnMultiPerson),
  task('Task', SvgIcons.icnTask),
  rolePermission('Role & Permission', SvgIcons.icnPrivacyPolicy),
  deActiveAccount('Deactive Account', SvgIcons.icnDeActiveAccount),
  complaint('Complaints', SvgIcons.icnInfo);

  final String icon;
  final String title;

  const DrawerOptionEnum(this.title, this.icon);
  String getLocalizedValue(BuildContext context) {
    final l10n = context.localizations;
    switch (this) {
      case DrawerOptionEnum.attendance:
        return l10n.attendance;
      case DrawerOptionEnum.leave:
        return l10n.leave;
      case DrawerOptionEnum.visitor:
        return l10n.visitorLog;
      case DrawerOptionEnum.sos:
        return l10n.sos;
      case DrawerOptionEnum.instruction:
        return l10n.instruction;
      case DrawerOptionEnum.payroll:
        return l10n.payroll;
      case DrawerOptionEnum.payslips:
        return l10n.payslips;
      case DrawerOptionEnum.mark:
        return l10n.markOrNote;
      case DrawerOptionEnum.shift:
        return l10n.shift;
      case DrawerOptionEnum.logOut:
        return l10n.logout;
      case DrawerOptionEnum.guard:
        return l10n.guard;
      case DrawerOptionEnum.shifting:
        return l10n.shifting;
      case DrawerOptionEnum.assignGuard:
        return l10n.assignGuardScheduling;
      case DrawerOptionEnum.site:
        return l10n.site;
      case DrawerOptionEnum.guardType:
        return l10n.guardType;
      case DrawerOptionEnum.task:
        return l10n.task;
      case DrawerOptionEnum.rolePermission:
        return l10n.rolePermission;
      case DrawerOptionEnum.deActiveAccount:
        return l10n.deactiveAccount;
      case DrawerOptionEnum.complaint:
        return l10n.complaints;
    }
  }
}

class ProfileView extends StatelessWidget {
  const ProfileView({super.key});

  void _onLogoutStatusChanged(BuildContext context, ProfileState state) {
    if (state.logoutStatus case ProgressStatusSuccess<bool>()) {
      context.go('/login');
      context.read<MainNavigationBloc>().add(const MainSocketDisConnect());
      context.read<UserProfileBloc>().add(const UserLoggedOut());
    } else if (state.deActiveAccountStatus case ProgressStatusSuccess<bool>()) {
      context.go('/login');
      context.read<MainNavigationBloc>().add(const MainSocketDisConnect());
      context.read<UserProfileBloc>().add(const UserLoggedOut());
    }
  }

  @override
  Widget build(BuildContext context) {
    return BlocProvider(
      create: (context) => ProfileBloc(
        authRepository: RepositoryProvider.of(context),
        loadingHandler: LoadingDialogHandler(context: context),
        userRepository: RepositoryProvider.of(context),
        localStorageService: DependencyHelper.instance.get(),
        socketClientService: DependencyHelper.instance.get(),
      ),
      child: BlocListener<ProfileBloc, ProfileState>(
        listenWhen: (previous, current) =>
            previous.logoutStatus != current.logoutStatus ||
            previous.deActiveAccountStatus != current.deActiveAccountStatus,
        listener: _onLogoutStatusChanged,
        child: const _ProfileView(),
      ),
    );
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
    LocalStorageService pref = DependencyHelper.instance<LocalStorageService>();
    final statusBarHeight = MediaQuery.of(context).padding.top;
    const appBarHeight = kToolbarHeight;
    final profilePosition = (statusBarHeight + appBarHeight) - Spacing.xxxLarge;
    final colorScheme = context.colorScheme;
    final l10n = context.localizations;
    final textTheme = context.theme.textTheme;
    final userData = context.select<UserProfileBloc, UserData?>((value) => value.state.data);
    UserType? userType = UserType.values.firstWhereOrNull((element) => element.value == userData?.userType);
    final rolePermissionList = context.select<UserProfileBloc, List<String>>((value) => value.state.rolePermissionList);
    final guardList = [
      DrawerOptionEnum.attendance,
      DrawerOptionEnum.leave,
      DrawerOptionEnum.complaint,
      DrawerOptionEnum.visitor,
      DrawerOptionEnum.sos,
      DrawerOptionEnum.payslips,
      DrawerOptionEnum.mark,
      DrawerOptionEnum.deActiveAccount,
      DrawerOptionEnum.logOut,
    ];
    final companyList = [
      DrawerOptionEnum.site,
      DrawerOptionEnum.complaint,
      DrawerOptionEnum.guardType,
      DrawerOptionEnum.guard,
      DrawerOptionEnum.payroll,
      DrawerOptionEnum.attendance,
      DrawerOptionEnum.shifting,
      DrawerOptionEnum.assignGuard,
      DrawerOptionEnum.visitor,
      DrawerOptionEnum.leave,
      DrawerOptionEnum.task,
      DrawerOptionEnum.rolePermission,
      DrawerOptionEnum.deActiveAccount,
      DrawerOptionEnum.logOut,
    ];

    if ({UserType.supervisor}.contains(userType)) {
      final rolePermissions = rolePermissionList;

      final permissionToDrawerMap = {
        RolePermissionEnum.siteList.key: DrawerOptionEnum.site,
        RolePermissionEnum.leaveList.key: DrawerOptionEnum.leave,
        RolePermissionEnum.guardList.key: DrawerOptionEnum.guard,
        RolePermissionEnum.complaintList.key: DrawerOptionEnum.complaint,
        RolePermissionEnum.schedulingList.key: DrawerOptionEnum.assignGuard,
        RolePermissionEnum.shiftingList.key: DrawerOptionEnum.shifting,
        RolePermissionEnum.taskMainList.key: DrawerOptionEnum.task,
        RolePermissionEnum.visitorList.key: DrawerOptionEnum.visitor,
        RolePermissionEnum.payrollSettingList.key: DrawerOptionEnum.payroll,
        RolePermissionEnum.attendanceList.key: DrawerOptionEnum.attendance,
        RolePermissionEnum.guardTypeList.key: DrawerOptionEnum.guardType,
      };

      for (final entry in permissionToDrawerMap.entries) {
        if (!rolePermissions.contains(entry.key)) {
          companyList.remove(entry.value);
        }
      }
      if (!rolePermissions.contains(RolePermissionEnum.supervisorRoleList.key) &&
          !rolePermissions.contains(RolePermissionEnum.supervisorList.key)) {
        companyList.remove(DrawerOptionEnum.rolePermission);
      }
    }
    List<DrawerOptionEnum> getDrawerOptions(UserType? userType) {
      switch (userType) {
        case UserType.guard:
          return guardList;
        case UserType.company || UserType.supervisor:
          return companyList;
        default:
          return [];
      }
    }

    final drawerOptionsList = getDrawerOptions(userType);
    return Scaffold(
      extendBodyBehindAppBar: true,
      extendBody: true,
      body: BlocBuilder<ProfileBloc, ProfileState>(
        builder: (context, state) {
          return Stack(
            fit: StackFit.expand,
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
                    child: Column(
                      children: [
                        const Gap(Spacing.xxxLarge + Spacing.xxxLarge + Spacing.small),
                        Padding(
                          padding: const EdgeInsets.symmetric(horizontal: Spacing.large),
                          child: Text(
                            userData?.name ?? '-',
                            textAlign: TextAlign.center,
                            style: textTheme.bodyLarge?.copyWith(fontSize: 18),
                          ),
                        ),
                        const Gap(Spacing.xSmall),
                        Text(
                          userData?.email ?? '-',
                          textAlign: TextAlign.center,
                          style: textTheme.bodyMedium?.copyWith(color: colorScheme.onSurface),
                        ),
                        const Gap(Spacing.xSmall),
                        UserTypeButtonView(
                          buttonColor: StatusColor.of(context).success,
                          text: userType?.getLocalizedValue() ?? '',
                        ),
                        if ({UserType.supervisor}.contains(userType)
                            ? (rolePermissionList.contains(RolePermissionEnum.companyProfileView.key))
                            : true) ...[
                          const Gap(Spacing.normal),
                          IntrinsicWidth(
                            child: MaterialButton(
                              shape: const RoundedRectangleBorder(borderRadius: ShapeBorderRadius.medium),
                              color: colorScheme.primary,
                              onPressed: () => context.push('${context.currentPath}/edit-profile'),
                              padding: const EdgeInsets.symmetric(horizontal: Spacing.normal, vertical: Spacing.small),
                              child: Text(
                                l10n.userProfile,
                                style: textTheme.bodyMedium?.copyWith(fontSize: 14, color: colorScheme.onPrimary),
                              ),
                            ),
                          ),
                        ],
                        const Gap(Spacing.xSmall),
                        Expanded(
                          child: ListView.separated(
                            padding: EdgeInsets.zero.copyWith(top: Spacing.xxLarge, bottom: Spacing.medium),
                            itemCount: drawerOptionsList.length,
                            itemBuilder: (context, index) {
                              return MenuListWidget(
                                icon: drawerOptionsList[index].icon,
                                title: drawerOptionsList[index].getLocalizedValue(context),
                                onTap: () async {
                                  final option = drawerOptionsList[index];
                                  switch (option) {
                                    case DrawerOptionEnum.attendance:
                                      context.push('${context.currentPath}/attendance');
                                      break;
                                    case DrawerOptionEnum.leave:
                                      context.push('${context.currentPath}/leave');
                                      break;
                                    case DrawerOptionEnum.complaint:
                                      context.push('${context.currentPath}/complaint');
                                      break;
                                    case DrawerOptionEnum.visitor:
                                      context.push('${context.currentPath}/visitor-log');
                                      break;
                                    case DrawerOptionEnum.sos:
                                      await sosLocationPermission(context, () {
                                        if ((pref.isGuardCheckIn ?? false)) {
                                          context.push('${context.currentPath}/sos-screen');
                                        } else {
                                          showErrorMessage(
                                            context: context,
                                            content: context.localizations.sosAlertMessage,
                                          );
                                        }
                                      });
                                      break;
                                    case DrawerOptionEnum.instruction:
                                      context.push('${context.currentPath}/instruction');
                                      break;
                                    case DrawerOptionEnum.payroll:
                                      context.push('${context.currentPath}/company-payroll');
                                      break;
                                    case DrawerOptionEnum.payslips:
                                      context.push('${context.currentPath}/payslips');
                                      break;
                                    case DrawerOptionEnum.mark:
                                      context.push('${context.currentPath}/mark-or-note');
                                      break;
                                    // case DrawerOptionEnum.penalties:
                                    //   break;
                                    case DrawerOptionEnum.shift:
                                      context.push('${context.currentPath}/shift');
                                      break;
                                    case DrawerOptionEnum.guard:
                                      context.push('${context.currentPath}/guard-list');
                                      break;
                                    case DrawerOptionEnum.logOut:
                                      logout(
                                        context,
                                        onTap: () => context.read<ProfileBloc>().add(UserLogoutRequested()),
                                      );
                                      break;
                                    case DrawerOptionEnum.site:
                                      context.push('${context.currentPath}/create-site-list');
                                      break;
                                    case DrawerOptionEnum.shifting:
                                      context.push('${context.currentPath}/shifting-list');
                                      break;

                                    case DrawerOptionEnum.assignGuard:
                                      context.push('${context.currentPath}/schedule-list');
                                      break;
                                    case DrawerOptionEnum.guardType:
                                      context.push('${context.currentPath}/create-guard-type-list-view');
                                      break;
                                    case DrawerOptionEnum.task:
                                      context.push('${context.currentPath}/task-list');
                                      break;
                                    case DrawerOptionEnum.rolePermission:
                                      context.push('${context.currentPath}/role-permission');
                                      break;
                                    case DrawerOptionEnum.deActiveAccount:
                                      deActiveAccount(
                                        context,
                                        onTap: () => context.read<ProfileBloc>().add(DeActiveAccount()),
                                      );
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
                      Padding(
                        padding: PaddingValue.xMedium,
                        child: ClipPath(
                          clipper: ShieldClipper(),
                          child: Container(
                            height: 90,
                            width: 90,
                            decoration: BoxDecoration(color: colorScheme.primary),
                            child: Center(
                              child: userData != null && !userData.profileImage.isNullOrEmpty
                                  ? NetworkImageBuilder.square(
                                      imageUrl:
                                          '${AppEnvironment.fromDartEnvironment().imageBaseUrl}${userData.profileImage}',
                                      fit: BoxFit.cover,
                                      size: 90,
                                      placeholderBuilder: (context) => const UserAvatar(),
                                    )
                                  : Text(
                                      (userData?.name ?? '-').toDefaultProfile(),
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
