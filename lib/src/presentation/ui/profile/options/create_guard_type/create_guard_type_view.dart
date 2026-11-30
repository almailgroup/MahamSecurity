import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:lottie/lottie.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/logic/user_profile/user_profile_bloc.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/create_guard_type/logic/create_guard_type_bloc.dart';
import 'package:security_saas/src/presentation/ui/profile/options/create_guard_type/logic/create_guard_type_event.dart';
import 'package:security_saas/src/presentation/ui/profile/options/create_guard_type/logic/create_guard_type_state.dart';
import 'package:security_saas/src/presentation/ui/profile/options/create_guard_type/widget/widget.dart';
import 'package:security_saas/src/utils/enum.dart';
import 'package:security_saas/src/utils/loading_dialog_handler.dart';

class CreateGuardTypeView extends StatelessWidget {
  const CreateGuardTypeView({super.key});

  @override
  Widget build(BuildContext context) {
    return BlocProvider(
      create: (context) => CreateGuardTypeBloc(
        const CreateGuardTypeState(),
        companyRepository: RepositoryProvider.of(context),
        guardRepository: RepositoryProvider.of(context),
        loadingHandler: LoadingDialogHandler(context: context),
      ),
      child: const _CreateGuardTypeListView(),
    );
  }
}

class _CreateGuardTypeListView extends StatefulWidget {
  const _CreateGuardTypeListView();

  @override
  State<_CreateGuardTypeListView> createState() => _CreateGuardTypeListViewState();
}

class _CreateGuardTypeListViewState extends State<_CreateGuardTypeListView> {
  late final TextEditingController _searchController;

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
    final list = context.select<CreateGuardTypeBloc, List<GuardType>>((value) => value.state.data);
    final mediaQueryPadding = context.mediaQueryPadding;
    final l10n = context.localizations;
    final ThemeData(:colorScheme) = context.theme;
    final ThemeData(:textTheme) = context.theme;
    final loading = context.select<CreateGuardTypeBloc, bool>((value) => value.state.loading);
    final userData = context.select<UserProfileBloc, UserData?>((value) => value.state.data);
    final rolePermissionList = context.select<UserProfileBloc, List<String>>((value) => value.state.rolePermissionList);
    UserType? userType = UserType.values.firstWhereOrNull((element) => element.value == userData?.userType);
    final bloc = context.read<CreateGuardTypeBloc>();
    final isSupervisor = {UserType.companyRole}.contains(userType);
    final canView = !isSupervisor || rolePermissionList.contains(RolePermissionEnum.employeeTypeList.key);
    final canAdd =
        !isSupervisor ||
        (rolePermissionList.contains(RolePermissionEnum.employeeTypeAdd.key) &&
            rolePermissionList.contains(RolePermissionEnum.employeeTypeList.key));
    final canEdit = !isSupervisor || rolePermissionList.contains(RolePermissionEnum.employeeTypeUpdate.key);
    final canDelete = !isSupervisor || rolePermissionList.contains(RolePermissionEnum.employeeTypeDelete.key);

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
                child: BlocSelector<CreateGuardTypeBloc, PaginationListState<GuardType>, bool>(
                  selector: (_) => bloc.isFilterApplied,
                  builder: (context, isFilterApplied) {
                    return SearchTextField(
                      controller: _searchController,
                      hasActiveFilter: isFilterApplied,
                      onChanged: (value) => bloc.add(SearchGuardType(value)),
                      onTapFilter: () async {
                        final result = await commonFilterStatusDialog(
                          context: context,
                          selectStatus: bloc.selectStatus?.getLocalizedValue(),
                          onClearFilter: isFilterApplied
                              ? () => bloc.add(const ClearGuardTypeFilters())
                              : null,
                        );
                        if (result == null) return;
                        bloc.add(ChangeStatusEvent(selectStatus: result));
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
                      return _buildEmptyPlaceholder(l10n);
                    } else {
                      return Scrollbar(
                        child: CustomScrollView(
                          slivers: [
                            SliverGuardTypeList(
                              itemCount: list.length,
                              itemBuilder: (context, index) {
                                final item = list[index];
                                final isActive = item.isActive == ActiveStatus.active.value;
                                return GuardTypeView(
                                  data: item,
                                  isActiveBool: isActive,
                                  textTheme: textTheme,
                                  l10n: l10n,
                                  colorScheme: colorScheme,
                                  showEditButton: canEdit,
                                  showDeleteButton: canDelete,
                                  onTapEdit: () =>
                                      createOrUpdateGuardTypeDialog(context: context, existingType: item, index: index),
                                  onTapDelete: () {
                                    context.pop();
                                    bloc.add(
                                      DeleteGuardTypeList(item.id ?? '', () {
                                        showSuccessMessage(
                                          context: context,
                                          content: context.localizations.employeeTypeDeletedSuccessfully,
                                        );
                                      }),
                                    );
                                  },
                                  onTapActiveInactive: () {
                                    onActiveInActiveGuardType(
                                      l10n: l10n,
                                      context: context,
                                      onTap: () {
                                        context.pop();
                                        bloc.add(ActiveDeActiveGuardTypeList(item.id ?? '', index));
                                      },
                                      isActive: isActive,
                                    );
                                  },
                                );
                              },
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
      appBar: CustomAppBar(title: l10n.employeeTypeTitle),
      body: SafeArea(top: false, child: buildBody()),
      floatingActionButton: canAdd
          ? CommonFloatingButton(
              onPressed: () async {
                final isRefresh = await createOrUpdateGuardTypeDialog(context: context);
                if (isRefresh && context.mounted) {
                  bloc.add(const RefreshPaginationList());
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
      itemBuilder: (c, _) => const GuardTypeItemShimmer(),
      separatorBuilder: (c, _) => const Gap(Spacing.large),
    );
  }

  Widget _buildEmptyPlaceholder(AppLocalizations l10n) {
    return EmptyDataView(
      icon: LottieBuilder.asset(LottieFiles.emptyView, height: 200, fit: BoxFit.cover),
      title: l10n.noEmployeeTypeYet,
      description: l10n.addEmployeeTypeUsingTheBottomRightButton,
    );
  }

  Widget _buildBottomLoader(List<GuardType> list) {
    return Builder(
      builder: (context) {
        final reachAtEnd = context.select<CreateGuardTypeBloc, bool>((value) => value.state.reachAtEnd);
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
