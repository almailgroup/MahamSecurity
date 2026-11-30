import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:lottie/lottie.dart';
import 'package:security_saas/src/app/routes/routes.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/model/selfie_reminder_setting_model.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/presentation.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/add_guard/guard_change_password_flow.dart';
import 'package:security_saas/src/presentation/ui/profile/options/add_guard/logic/guard_list_event.dart';
import 'package:security_saas/src/presentation/ui/profile/options/add_guard/logic/guard_list_state.dart';
import 'package:security_saas/src/presentation/ui/profile/options/add_guard/widgets/widgets.dart';
import 'package:security_saas/src/presentation/ui/profile/options/missed_selfie_actions/selfie_reminder_flow.dart';
import 'package:security_saas/src/presentation/ui/profile/options/peer_verification/assign_peer_verification_view.dart';
import 'package:security_saas/src/utils/enum.dart';
import 'package:security_saas/src/utils/loading_dialog_handler.dart';

import 'logic/guard_list_bloc.dart';

class GuardListScreen extends StatelessWidget {
  const GuardListScreen({super.key, this.initialSite});

  final SiteData? initialSite;

  @override
  Widget build(BuildContext context) {
    return BlocProvider(
      create: (context) => GuardListBloc(
        const GuardListState(),
        guardRepository: RepositoryProvider.of(context),
        companyRepository: RepositoryProvider.of(context),
        settingRepository: RepositoryProvider.of(context),
        userRepository: RepositoryProvider.of(context),
        loadingHandler: LoadingDialogHandler(context: context),
        initialSite: initialSite,
      )..add(const GetFilterData()),
      child: const _GuardListScreen(),
    );
  }
}

class _GuardListScreen extends StatefulWidget {
  const _GuardListScreen();

  @override
  State<_GuardListScreen> createState() => _GuardListScreenState();
}

class _GuardListScreenState extends State<_GuardListScreen> {
  late final TextEditingController _searchController;
  bool _isFilterDialogOpen = false;

  @override
  void initState() {
    _searchController = TextEditingController();
    super.initState();
    context.read<UserProfileBloc>().add(const GetRolePermission());
  }

  @override
  void dispose() {
    _searchController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final list = context.select<GuardListBloc, List<GuardResponseData>>((value) => value.state.data);
    final selfieReminderSettings = context.select<GuardListBloc, SelfieReminderSettingModel?>((value) {
      final current = value.state;
      return current is GuardListState ? current.selfieReminderSettings : value.selfieReminderSettings;
    });
    final mediaQueryPadding = context.mediaQueryPadding;
    final localizations = context.localizations;
    final userData = context.select<UserProfileBloc, UserData?>((value) => value.state.data);
    final rolePermissionList = context.select<UserProfileBloc, List<String>>((value) => value.state.rolePermissionList);
    UserType? userType = UserType.values.firstWhereOrNull((element) => element.value == userData?.userType);
    final bloc = context.read<GuardListBloc>();
    final isSites = {UserType.siteSupervisor}.contains(userType);
    final isSupervisor = {UserType.companyRole}.contains(userType);
    final isCompany = userType == UserType.company;
    final canAssignPeerVerification =
        !isSites &&
        (isCompany || (isSupervisor && rolePermissionList.contains(RolePermissionEnum.peerVerificationAdd.key)));
    final canNotifyExpiredDocuments =
        !isSites &&
        (isCompany || (isSupervisor && rolePermissionList.contains(RolePermissionEnum.expireDocumentNotification.key)));
    final showAddButton =
        !isSites &&
        !(isSupervisor &&
            (!(rolePermissionList.contains(RolePermissionEnum.employeeAdd.key)) ||
                !(rolePermissionList.contains(RolePermissionEnum.employeeList.key))));
    final canView = !isSupervisor || rolePermissionList.contains(RolePermissionEnum.employeeList.key);
    final canViewDetails = !isSupervisor || rolePermissionList.contains(RolePermissionEnum.employeeView.key);
    final loading = context.select<GuardListBloc, bool>((value) => value.state.loading);
    final shouldLoadSiteList = userType?.showsSiteFilterInLists ?? false;

    Widget buildBody() {
      if (!canView) {
        return const AccessDeniedView();
      }
      return RefreshIndicator(
        displacement: mediaQueryPadding.top + Spacing.small,
        onRefresh: () {
          bloc.add(const RefreshPaginationList());
          return Future.value();
        },
        child: LoadMoreListener(
          onScrollToEnd: () => bloc.add(const LoadMorePaginationList()),
          child: Column(
            children: [
              Padding(
                padding: const EdgeInsets.symmetric(horizontal: Spacing.large, vertical: Spacing.xMedium),
                child: BlocSelector<GuardListBloc, PaginationListState<GuardResponseData>, bool>(
                  selector: (_) => bloc.isFilterApplied,
                  builder: (context, isFilterApplied) {
                    return SearchTextField(
                      controller: _searchController,
                      hasActiveFilter: isFilterApplied,
                      onChanged: (value) => bloc.add(SearchGuardList(value)),
                      onTapFilter: () async {
                        if (_isFilterDialogOpen) return;
                        _isFilterDialogOpen = true;

                        if (bloc.guardTypeList.isEmpty || (shouldLoadSiteList && bloc.siteList.isEmpty)) {
                          await bloc.getFilterData();
                        }
                        if (!context.mounted) {
                          _isFilterDialogOpen = false;
                          return;
                        }

                        final result = await _openFilterSheet(
                          context: context,
                          siteList: bloc.siteList,
                          guardTypeList: bloc.guardTypeList,
                          selectedSiteId: bloc.siteId,
                          selectedGuardTypeId: bloc.guardTypeId,
                          selectedStatus: bloc.selectStatus?.getLocalizedValue(),
                          selectedIsExpire: bloc.isExpire,
                          hasAppliedFilters: isFilterApplied,
                          showSiteFilter: bloc.initialSite == null && (userType?.showsSiteFilterInLists ?? false),
                        );

                        _isFilterDialogOpen = false;

                        if (result != null) {
                          if (result['reset'] == true) {
                            bloc.add(const ClearGuardFilters());
                            return;
                          }
                          bloc.add(
                            FilterGuardList(
                              siteId: result['siteId'] as String?,
                              guardTypeId: result['guardTypeId'] as String?,
                              selectStatus: result['status'] as String?,
                              isExpire: result['isExpire'] as bool?,
                            ),
                          );
                        }
                      },
                    );
                  },
                ),
              ),
              Expanded(
                child: Builder(
                  builder: (_) {
                    if (loading && list.isEmpty) {
                      return _buildLoadingShimmerList();
                    } else if (list.isEmpty) {
                      return _buildEmptyPlaceholder(localizations);
                    } else {
                      return Scrollbar(
                        child: CustomScrollView(
                          slivers: [
                            SliverGuardList(
                              itemCount: list.length,
                              itemBuilder: (context, index) => GuardItemView(
                                onTap: canViewDetails
                                    ? () {
                                        context.push('${context.currentPath}/guard-details', extra: list[index]);
                                      }
                                    : () {},
                                showActiveButton: isSites
                                    ? false
                                    : isSupervisor
                                    ? rolePermissionList.contains(RolePermissionEnum.employeeUpdate.key)
                                    : true,
                                showDeleteButton: isSites
                                    ? false
                                    : isSupervisor
                                    ? rolePermissionList.contains(RolePermissionEnum.employeeDelete.key)
                                    : true,
                                showEditButton: isSites
                                    ? false
                                    : isSupervisor
                                    ? rolePermissionList.contains(RolePermissionEnum.employeeUpdate.key)
                                    : true,
                                showChangePasswordButton: isSites
                                    ? false
                                    : isSupervisor
                                    ? rolePermissionList.contains(
                                        RolePermissionEnum.supervisorEmployeeChangesPassword.key,
                                      )
                                    : true,
                                showSendSelfieReminderButton:
                                    !isSites &&
                                    canSendSelfieReminder(userType: userType, permissions: rolePermissionList) &&
                                    bloc.isSelfieVerificationEnabled(list[index], selfieReminderSettings),
                                showPeerVerificationButton: canAssignPeerVerification,
                                showSendManualNotificationButton:
                                    canNotifyExpiredDocuments &&
                                    (bloc.isExpire || list[index].isDocumentExpired == true),
                                onTapSendSelfieReminder: () => onSendSelfieReminderConfirmation(
                                  context,
                                  guardName: list[index].name ?? 'Guard',
                                  onTap: () {
                                    context.pop();
                                    context.read<GuardListBloc>().add(
                                      SendSelfieReminderEvent(list[index].id.toString(), () {
                                        showSuccessMessage(
                                          context: context,
                                          content: context.localizations.selfieReminderSentTo(
                                            list[index].name ?? 'Guard',
                                          ),
                                        );
                                      }),
                                    );
                                  },
                                ),
                                onTapPeerVerification: () {
                                  Navigator.of(context).push(
                                    MaterialPageRoute<void>(
                                      builder: (_) => AssignPeerVerificationScreen(
                                        args: AssignPeerVerificationArgs(
                                          guardId: list[index].id,
                                          guardName: list[index].name,
                                          lockGuard: true,
                                        ),
                                      ),
                                    ),
                                  );
                                },
                                onTapSendManualNotification: () => onSendManualNotificationConfirmation(
                                  context,
                                  guardName: list[index].name ?? 'Guard',
                                  onTap: () {
                                    context.pop();
                                    context.read<GuardListBloc>().add(
                                      SendManualNotificationEvent(list[index].id.toString(), () {
                                        showSuccessMessage(
                                          context: context,
                                          content: context.localizations.sendNotification,
                                        );
                                      }),
                                    );
                                  },
                                ),
                                data: list[index],
                                onTapDelete: () => onDeleteGuard(
                                  context,
                                  onTap: () {
                                    context.pop();
                                    context.read<GuardListBloc>().add(
                                      DeleteGuardList(list[index].id.toString(), () {
                                        showSuccessMessage(
                                          context: context,
                                          content: localizations.employeeDeletedSuccessfully,
                                        );
                                      }),
                                    );
                                  },
                                ),
                                onTapEdit: () => context
                                    .push(
                                      '${context.currentPath}/guard-entry',
                                      extra: GuardResponseData(
                                        id: list[index].id,
                                        moduleType: FormActionType.edit.value,
                                      ),
                                    )
                                    .then((value) {
                                      if (value == true && context.mounted) {
                                        context.read<GuardListBloc>().add(const RefreshPaginationList());
                                      }
                                    }),
                                onTapChangePassword: () {
                                  presentGuardPasswordChangeFlow(
                                    context,
                                    userId: list[index].id ?? '',
                                    userName: list[index].name ?? '',
                                  ).then((didChange) {
                                    if (didChange && context.mounted) {
                                      context.read<GuardListBloc>().add(const RefreshPaginationList());
                                    }
                                  });
                                },
                                onTapActiveInactive: () => onActiveInActiveGuard(
                                  context,
                                  onTap: () {
                                    context.pop();
                                    context.read<GuardListBloc>().add(
                                      ActiveDeActiveGuardList(list[index].id.toString(), index),
                                    );
                                  },
                                  isActive: list[index].isActive == ActiveStatus.active.value,
                                ),
                              ),
                            ),
                            _buildBottomLoader(list),
                            SliverGap(mediaQueryPadding.bottom + (showAddButton ? 88 : Spacing.normal)),
                          ],
                        ),
                      );
                    }
                  },
                ),
              ),
            ],
          ),
        ),
      );
    }

    return Scaffold(
      appBar: CustomAppBar(title: localizations.employeeListTitle),
      body: SafeArea(top: false, child: buildBody()),
      floatingActionButton: showAddButton
          ? CommonFloatingButton(
              onPressed: () async {
                if (context.mounted) {
                  context
                      .push(
                        '${context.currentPath}/guard-entry',
                        extra: GuardResponseData(moduleType: FormActionType.add.value),
                      )
                      .then((value) {
                        if (value == true && context.mounted) {
                          context.read<GuardListBloc>().add(const RefreshPaginationList());
                        }
                      });
                }
              },
            )
          : null,
    );
  }

  Widget _buildLoadingShimmerList() {
    return ListView.separated(
      padding: const EdgeInsets.symmetric(horizontal: Spacing.large),
      itemCount: 10,
      physics: const NeverScrollableScrollPhysics(),
      shrinkWrap: true,
      itemBuilder: (c, _) => const GuardItemShimmer(),
      separatorBuilder: (c, _) => const Gap(Spacing.large),
    );
  }

  Widget _buildEmptyPlaceholder(AppLocalizations l10n) {
    return EmptyDataView(
      icon: LottieBuilder.asset(LottieFiles.emptyView, height: 200, fit: BoxFit.cover),
      title: l10n.emptyEmployeeTitle,
      description: l10n.addEmployeeDesc,
    );
  }

  Widget _buildBottomLoader(List<GuardResponseData> list) {
    return Builder(
      builder: (context) {
        final reachAtEnd = context.select<GuardListBloc, bool>((value) => value.state.reachAtEnd);
        final showLoaderMore = !reachAtEnd && list.isNotEmpty;
        return SliverVisibility(
          visible: showLoaderMore,
          sliver: const SliverMainAxisGroup(
            slivers: [
              SliverPadding(
                padding: EdgeInsetsDirectional.symmetric(vertical: Spacing.xSmall),
                sliver: SliverToBoxAdapter(child: LoadingIndicator(size: 30)),
              ),
            ],
          ),
        );
      },
    );
  }

  Future<Map<String, dynamic>?> _openFilterSheet({
    required BuildContext context,
    required List<SiteData> siteList,
    required List<GuardType> guardTypeList,
    String? selectedSiteId,
    String? selectedGuardTypeId,
    String? selectedStatus,
    bool selectedIsExpire = false,
    required bool hasAppliedFilters,
    bool showSiteFilter = true,
  }) async {
    final l10n = context.localizations;
    final statusList = [
      ActiveStatus.all.getLocalizedValue(),
      ActiveStatus.active.getLocalizedValue(),
      ActiveStatus.inactive.getLocalizedValue(),
    ];

    String? tempSiteId = selectedSiteId;
    String? tempGuardTypeId = selectedGuardTypeId;
    String? tempStatus = selectedStatus;
    bool tempIsExpire = selectedIsExpire;

    return showModalBottomSheet<Map<String, dynamic>?>(
      context: context,
      isScrollControlled: true,
      useSafeArea: true,
      backgroundColor: Colors.transparent,
      builder: (dialogContext) {
        return StatefulBuilder(
          builder: (ctx, setState) {
            return CommonFilterBottomSheet(
              title: l10n.filter,
              subtitle: l10n.employeeList,
              onClear: hasAppliedFilters ? () => ctx.pop({'reset': true}) : null,
              onApply: () {
                ctx.pop({
                  'siteId': tempSiteId,
                  'guardTypeId': tempGuardTypeId,
                  'status': tempStatus,
                  'isExpire': tempIsExpire,
                });
              },
              child: Column(
                spacing: Spacing.medium,
                mainAxisSize: MainAxisSize.min,
                children: [
                  Material(
                    type: MaterialType.transparency,
                    child: CheckboxListTile(
                      title: const Text('Expired'),
                      value: tempIsExpire,
                      onChanged: (value) {
                        setState(() => tempIsExpire = value ?? false);
                      },
                      controlAffinity: ListTileControlAffinity.leading,
                      contentPadding: EdgeInsets.zero,
                      visualDensity: VisualDensity.compact,
                      side: BorderSide(color: Theme.of(context).colorScheme.onSurface.applyOpacity(0.5)),
                    ),
                  ),
                  if (showSiteFilter)
                    InputFieldDecoration(
                      labelText: l10n.site,
                      child: CustomDropDown(
                        items: [l10n.all, ...siteList.map((e) => e.nameWithEmail)],
                        value: tempSiteId == null
                            ? l10n.all
                            : siteList.firstWhereOrNull((e) => e.id == tempSiteId)?.nameWithEmail ?? l10n.all,
                        onChanged: (value) {
                          setState(() {
                            if (value == l10n.all) {
                              tempSiteId = null;
                            } else {
                              tempSiteId = siteList
                                  .firstWhereOrNull((e) => e.nameWithEmail == value || e.name == value)
                                  ?.id;
                            }
                          });
                        },
                        hintText: l10n.selectSite,
                      ),
                    ),
                  InputFieldDecoration(
                    labelText: l10n.employeeType,
                    child: CustomDropDown(
                      items: [l10n.all, ...guardTypeList.map((e) => e.title ?? '')],
                      value: tempGuardTypeId == null
                          ? l10n.all
                          : guardTypeList.firstWhereOrNull((e) => e.id == tempGuardTypeId)?.title ?? l10n.all,
                      onChanged: (value) {
                        setState(() {
                          if (value == l10n.all) {
                            tempGuardTypeId = null;
                          } else {
                            tempGuardTypeId = guardTypeList.firstWhereOrNull((e) => e.title == value)?.id;
                          }
                        });
                      },
                      hintText: l10n.selectEmployeeType,
                    ),
                  ),
                  InputFieldDecoration(
                    labelText: l10n.selectStatus,
                    child: CustomDropDown(
                      items: statusList,
                      value: tempStatus,
                      onChanged: (value) {
                        setState(() => tempStatus = value);
                      },
                      hintText: '',
                    ),
                  ),
                ],
              ),
            );
          },
        );
      },
    );
  }
}
