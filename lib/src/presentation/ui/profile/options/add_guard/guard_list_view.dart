import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:lottie/lottie.dart';
import 'package:security_saas/src/app/routes/routes.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/model/site_list_model.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/logic/user_profile/user_profile_bloc.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/add_guard/logic/guard_list_event.dart';
import 'package:security_saas/src/presentation/ui/profile/options/add_guard/logic/guard_list_state.dart';
import 'package:security_saas/src/presentation/ui/profile/options/add_guard/widgets/widgets.dart';
import 'package:security_saas/src/utils/enum.dart';
import 'package:security_saas/src/utils/loading_dialog_handler.dart';
import 'logic/guard_list_bloc.dart';

class GuardListScreen extends StatelessWidget {
  const GuardListScreen({super.key});

  @override
  Widget build(BuildContext context) {
    return BlocProvider(
      create: (context) => GuardListBloc(
        const GuardListState(),
        guardRepository: RepositoryProvider.of(context),
        companyRepository: RepositoryProvider.of(context),
        loadingHandler: LoadingDialogHandler(context: context),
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
  }

  @override
  void dispose() {
    _searchController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final list = context.select<GuardListBloc, List<GuardResponseData>>((value) => value.state.data);
    final mediaQueryPadding = context.mediaQueryPadding;
    final localizations = context.localizations;
    final userData = context.select<UserProfileBloc, UserData?>((value) => value.state.data);
    final rolePermissionList = context.select<UserProfileBloc, List<String>>((value) => value.state.rolePermissionList);
    UserType? userType = UserType.values.firstWhereOrNull((element) => element.value == userData?.userType);
    final bloc = context.read<GuardListBloc>();
    final isSupervisor = {UserType.supervisor}.contains(userType);
    final canView = !isSupervisor || rolePermissionList.contains(RolePermissionEnum.guardList.key);
    final loading = context.select<GuardListBloc, bool>((value) => value.state.loading);

    Widget buildBody() {
      if (!canView) {
        return const SizedBox.shrink();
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
                child: SearchTextField(
                  controller: _searchController,
                  onChanged: (value) => bloc.add(SearchGuardList(value)),
                  onTapFilter: () async {
                    if (_isFilterDialogOpen) return;
                    _isFilterDialogOpen = true;

                    if (bloc.siteList.isEmpty || bloc.guardTypeList.isEmpty) {
                      await bloc.getFilterData();
                    }
                    if (!context.mounted) {
                      _isFilterDialogOpen = false;
                      return;
                    }

                    final result = await showFilterDialog(
                      context: context,
                      siteList: bloc.siteList,
                      guardTypeList: bloc.guardTypeList,
                      selectedSiteId: bloc.siteId,
                      selectedGuardTypeId: bloc.guardTypeId,
                      selectedStatus: bloc.selectStatus?.getLocalizedValue(),
                    );

                    _isFilterDialogOpen = false;

                    if (result != null) {
                      bloc.add(
                        FilterGuardList(
                          siteId: result['siteId'] as String?,
                          guardTypeId: result['guardTypeId'] as String?,
                          selectStatus: result['status'] as String?,
                        ),
                      );
                    }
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
                                showInfoButton: isSupervisor
                                    ? (rolePermissionList.contains(RolePermissionEnum.guardView.key))
                                    : true,
                                showDeleteButton: isSupervisor
                                    ? (rolePermissionList.contains(RolePermissionEnum.guardDelete.key))
                                    : true,
                                showEditButton: isSupervisor
                                    ? (rolePermissionList.contains(RolePermissionEnum.guardUpdate.key))
                                    : true,
                                data: list[index],
                                onTapDelete: () => onDeleteGuard(
                                  context,
                                  onTap: () {
                                    context.pop();
                                    context.read<GuardListBloc>().add(
                                      DeleteGuardList(list[index].id.toString(), () {
                                        showSuccessMessage(
                                          context: context,
                                          content: localizations.guardDeletedSuccessfully,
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
                            SliverGap(mediaQueryPadding.bottom + Spacing.normal),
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
      appBar: CustomAppBar(title: localizations.guardListTitle),
      body: SafeArea(top: false, child: buildBody()),
      floatingActionButton: isSupervisor && !(rolePermissionList.contains(RolePermissionEnum.guardAdd.key))
          ? null
          : CommonFloatingButton(
              onPressed: () => context
                  .push(
                    '${context.currentPath}/guard-entry',
                    extra: GuardResponseData(moduleType: FormActionType.add.value),
                  )
                  .then((value) {
                    if (value == true && context.mounted) {
                      context.read<GuardListBloc>().add(const RefreshPaginationList());
                    }
                  }),
            ),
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
      title: l10n.emptyGuardTitle,
      description: l10n.addGuardDesc,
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
}

Future<Map<String, dynamic>?> showFilterDialog({
  required BuildContext context,
  required List<SiteData> siteList,
  required List<GuardType> guardTypeList,
  String? selectedSiteId,
  String? selectedGuardTypeId,
  String? selectedStatus,
}) async {
  final l10n = context.localizations;
  List<String> statusList = [
    ActiveStatus.all.getLocalizedValue(),
    ActiveStatus.active.getLocalizedValue(),
    ActiveStatus.inactive.getLocalizedValue(),
  ];

  String? tempSiteId = selectedSiteId;
  String? tempGuardTypeId = selectedGuardTypeId;
  String? tempStatus = selectedStatus;

  return await showDialog<Map<String, dynamic>?>(
    context: context,
    builder: (context) {
      return StatefulBuilder(
        builder: (context, setState) {
          return CustomAlertDialog(
            title: l10n.filter,
            descriptionWidget: Padding(
              padding: const EdgeInsets.only(top: Spacing.small),
              child: Column(
                spacing: Spacing.small,
                mainAxisSize: MainAxisSize.min,
                children: [
                  InputFieldDecoration(
                    labelText: l10n.site,
                    child: CustomDropDown(
                      items: [l10n.all, ...siteList.map((e) => e.name ?? '')],
                      value: tempSiteId == null
                          ? l10n.all
                          : siteList.firstWhereOrNull((e) => e.id == tempSiteId)?.name ?? l10n.all,
                      onChanged: (value) {
                        setState(() {
                          if (value == l10n.all) {
                            tempSiteId = null;
                          } else {
                            tempSiteId = siteList.firstWhereOrNull((e) => e.name == value)?.id;
                          }
                        });
                      },
                      hintText: l10n.selectSite,
                    ),
                  ),
                  InputFieldDecoration(
                    labelText: l10n.guardType,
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
                      hintText: l10n.selectGuardType,
                    ),
                  ),
                  InputFieldDecoration(
                    labelText: l10n.selectStatus,
                    child: CustomDropDown(
                      items: statusList,
                      value: tempStatus,
                      onChanged: (value) {
                        setState(() {
                          tempStatus = value;
                        });
                      },
                      hintText: '',
                    ),
                  ),
                ],
              ),
            ),
            action: ElevatedButton(
              onPressed: () {
                context.pop({'siteId': tempSiteId, 'guardTypeId': tempGuardTypeId, 'status': tempStatus});
              },
              style: ElevatedButtonPrimaryStyle(context),
              child: Text(l10n.apply),
            ),
          );
        },
      );
    },
  );
}
