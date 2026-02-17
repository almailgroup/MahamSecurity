import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:lottie/lottie.dart';
import 'package:security_saas/src/app/routes/routes.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/logic/user_profile/user_profile_bloc.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/add_guard/logic/guard_list_event.dart';
import 'package:security_saas/src/presentation/ui/profile/options/add_guard/logic/guard_list_state.dart';
import 'package:security_saas/src/presentation/ui/profile/options/add_guard/widgets/widgets.dart';
import 'package:security_saas/src/presentation/ui/profile/options/create_guard_type/widget/widget.dart';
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
        loadingHandler: LoadingDialogHandler(context: context),
      ),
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
                    final result = await commonFilterStatusDialog(
                      context: context,
                      selectStatus: bloc.selectStatus?.getLocalizedValue(),
                    );
                    if (result == null) return;
                    bloc.add(ChangeStatusEvent(selectStatus: result));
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
                                        name: list[index].name,
                                        email: list[index].email,
                                        mobile: list[index].mobile,
                                        profileImage: list[index].profileImage,
                                        isActive: list[index].isActive,
                                        address: list[index].address,
                                        createdAt: list[index].createdAt,
                                        guard: list[index].guard,
                                        guardType: list[index].guardType,
                                        guardDocuments: list[index].guardDocuments,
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
