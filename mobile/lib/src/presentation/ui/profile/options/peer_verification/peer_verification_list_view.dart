import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:lottie/lottie.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/repository/peer_verification_repository.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/logic/user_profile/user_profile_bloc.dart';
import 'package:security_saas/src/presentation/logic/user_profile/user_profile_event.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/peer_verification/assign_peer_verification_view.dart';
import 'package:security_saas/src/presentation/ui/profile/options/peer_verification/logic/assigned_peer_verification_cubit.dart';
import 'package:security_saas/src/presentation/ui/profile/options/peer_verification/logic/peer_verification_list_bloc.dart';
import 'package:security_saas/src/presentation/ui/profile/options/peer_verification/logic/peer_verification_list_event.dart';
import 'package:security_saas/src/presentation/ui/profile/options/peer_verification/logic/peer_verification_list_state.dart';
import 'package:security_saas/src/presentation/ui/profile/options/peer_verification/peer_verification_capture_view.dart';
import 'package:security_saas/src/presentation/ui/profile/options/peer_verification/peer_verification_detail_view.dart';
import 'package:security_saas/src/presentation/ui/profile/options/peer_verification/widgets/peer_verification_filter_dialog.dart';
import 'package:security_saas/src/presentation/ui/profile/options/peer_verification/widgets/peer_verification_helpers.dart';
import 'package:security_saas/src/presentation/ui/profile/options/peer_verification/widgets/peer_verification_list_item.dart';
import 'package:security_saas/src/utils/enum.dart';
import 'package:security_saas/src/utils/loading_dialog_handler.dart';

class PeerVerificationListScreen extends StatelessWidget {
  const PeerVerificationListScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final userData = context.select<UserProfileBloc, UserData?>((value) => value.state.data);
    final userType = UserType.fromValue(userData?.userType);
    if (userType == UserType.guard) {
      return BlocProvider(
        create: (context) => AssignedPeerVerificationCubit(
          repository: RepositoryProvider.of<PeerVerificationRepository>(context),
        ),
        child: const _AssignedPeerVerificationView(),
      );
    }

    final permissions = context.select<UserProfileBloc, List<String>>((value) => value.state.rolePermissionList);
    if (!peerVerificationCanList(userType, permissions)) {
      return const _PeerVerificationListDenied();
    }

    return BlocProvider(
      create: (context) => PeerVerificationListBloc(
        const PeerVerificationListState(),
        repository: RepositoryProvider.of<PeerVerificationRepository>(context),
        loadingHandler: LoadingDialogHandler(context: context),
        loadSites: userType?.showsSiteFilterInLists ?? false,
      ),
      child: const _PeerVerificationListView(),
    );
  }
}

class _AssignedPeerVerificationView extends StatelessWidget {
  const _AssignedPeerVerificationView();

  @override
  Widget build(BuildContext context) {
    final l10n = context.localizations;
    final timezone = RepositoryProvider.of<CommonRepository>(context).getCompanyTimeZone();
    return Scaffold(
      appBar: CustomAppBar(title: l10n.peerVerification),
      body: BlocBuilder<AssignedPeerVerificationCubit, AssignedPeerVerificationState>(
        builder: (context, state) {
          if (state.loading && state.items.isEmpty) {
            return const Center(child: LoadingIndicator());
          }
          if (state.error != null && state.items.isEmpty) {
            return DataErrorView(
              error: state.error!,
              onRetry: () => context.read<AssignedPeerVerificationCubit>().load(),
            );
          }
          if (state.items.isEmpty) {
            return EmptyDataView(
              icon: LottieBuilder.asset(LottieFiles.emptyList, height: 200, fit: BoxFit.cover),
              title: l10n.noPeerVerificationAssignments,
            );
          }
          return RefreshIndicator(
            onRefresh: () => context.read<AssignedPeerVerificationCubit>().load(),
            child: ListView.separated(
              padding: const EdgeInsets.all(Spacing.large),
              itemCount: state.items.length,
              separatorBuilder: (context, index) => const Gap(Spacing.medium),
              itemBuilder: (context, index) {
                final item = state.items[index];
                return PeerVerificationListItem(
                  item: item,
                  timezone: timezone,
                  assigned: true,
                  onTap: () async {
                    final changed = await Navigator.of(context).push<bool>(
                      MaterialPageRoute(builder: (_) => PeerVerificationCaptureScreen(item: item)),
                    );
                    if (changed == true && context.mounted) {
                      context.read<AssignedPeerVerificationCubit>().load();
                    }
                  },
                );
              },
            ),
          );
        },
      ),
    );
  }
}

class _PeerVerificationListDenied extends StatefulWidget {
  const _PeerVerificationListDenied();

  @override
  State<_PeerVerificationListDenied> createState() => _PeerVerificationListDeniedState();
}

class _PeerVerificationListDeniedState extends State<_PeerVerificationListDenied> {
  @override
  void initState() {
    super.initState();
    final userType = UserType.fromValue(context.read<UserProfileBloc>().state.data?.userType);
    if (userType == UserType.companyRole) {
      context.read<UserProfileBloc>().add(const GetRolePermission());
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: CustomAppBar(title: context.localizations.peerVerification),
      body: const AccessDeniedView(),
    );
  }
}

class _PeerVerificationListView extends StatefulWidget {
  const _PeerVerificationListView();

  @override
  State<_PeerVerificationListView> createState() => _PeerVerificationListViewState();
}

class _PeerVerificationListViewState extends State<_PeerVerificationListView> {
  late final TextEditingController _searchController;

  @override
  void initState() {
    super.initState();
    _searchController = TextEditingController();
    final userType = UserType.fromValue(context.read<UserProfileBloc>().state.data?.userType);
    if (userType == UserType.companyRole) {
      context.read<UserProfileBloc>().add(const GetRolePermission());
    }
  }

  @override
  void dispose() {
    _searchController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final l10n = context.localizations;
    final bloc = context.read<PeerVerificationListBloc>();
    final timezone = RepositoryProvider.of<CommonRepository>(context).getCompanyTimeZone();
    final userData = context.select<UserProfileBloc, UserData?>((value) => value.state.data);
    final permissions = context.select<UserProfileBloc, List<String>>((value) => value.state.rolePermissionList);
    final userType = UserType.fromValue(userData?.userType);
    final canAssign = peerVerificationCanAssign(userType, permissions);
    final showSiteFilter = userType?.showsSiteFilterInLists ?? false;
    if (!peerVerificationCanList(userType, permissions)) {
      return Scaffold(appBar: CustomAppBar(title: l10n.peerVerification), body: const AccessDeniedView());
    }

    return Scaffold(
      appBar: CustomAppBar(
        title: l10n.peerVerification,
        action: [
          BlocSelector<PeerVerificationListBloc, PeerVerificationListState, bool>(
            selector: (_) => bloc.isFilterApplied,
            builder: (context, isFilterApplied) {
              if (!isFilterApplied) return const SizedBox.shrink();
              return TextButton(
                onPressed: () => bloc.add(const ClearPeerVerificationFilters()),
                child: Text(l10n.clearFilters),
              );
            },
          ),
        ],
      ),
      floatingActionButton: canAssign
          ? CommonFloatingButton(
              onPressed: () async {
                final changed = await Navigator.of(context).push<bool>(
                  MaterialPageRoute(builder: (_) => const AssignPeerVerificationScreen()),
                );
                if (changed == true && context.mounted) {
                  context.read<PeerVerificationListBloc>().add(const RefreshPaginationList());
                }
              },
            )
          : null,
      body: Column(
        children: [
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: Spacing.large, vertical: Spacing.xMedium),
            child: BlocSelector<PeerVerificationListBloc, PeerVerificationListState, bool>(
              selector: (_) => bloc.isFilterApplied,
              builder: (context, isFilterApplied) {
                return SearchTextField(
                  controller: _searchController,
                  hasActiveFilter: isFilterApplied,
                  onChanged: (value) => bloc.add(SearchPeerVerificationList(value)),
                  onTapFilter: () async {
                    final result = await showPeerVerificationFilterDialog(
                      context: context,
                      selectedStatus: bloc.statusFilter,
                      selectedSiteId: bloc.siteFilter,
                      sites: bloc.siteOptions,
                      showSiteFilter: showSiteFilter,
                      fromDateController: TextEditingController(
                        text: CommonDateFilterField.toDisplayDate(bloc.fromDateFilter),
                      ),
                      toDateController: TextEditingController(text: CommonDateFilterField.toDisplayDate(bloc.toDateFilter)),
                      onClearFilter: isFilterApplied ? () => bloc.add(const ClearPeerVerificationFilters()) : null,
                    );
                    if (result != null && context.mounted) {
                      bloc.add(
                        ApplyPeerVerificationFilter(
                          status: result['status'] as int?,
                          siteId: result['siteId'] as String?,
                          fromDate: result['fromDate'] as String?,
                          toDate: result['toDate'] as String?,
                        ),
                      );
                    }
                  },
                );
              },
            ),
          ),
          Expanded(
            child: BlocBuilder<PeerVerificationListBloc, PeerVerificationListState>(
              builder: (context, state) {
                if (state.error != null && state.data.isEmpty && !state.loading) {
                  return DataErrorView(error: state.error!, onRetry: () => bloc.add(const RefreshPaginationList()));
                }
                if (!state.loading && state.data.isEmpty) {
                  return EmptyDataView(
                    icon: LottieBuilder.asset(LottieFiles.emptyList, height: 200, fit: BoxFit.cover),
                    title: l10n.noPeerVerificationsFound,
                  );
                }
                if (state.loading && state.data.isEmpty) {
                  return const Center(child: LoadingIndicator());
                }
                return RefreshIndicator(
                  onRefresh: () {
                    bloc.add(const RefreshPaginationList());
                    return Future.value();
                  },
                  child: LoadMoreListener(
                    onScrollToEnd: () => bloc.add(const LoadMorePaginationList()),
                    child: CustomScrollView(
                      slivers: [
                        SliverPadding(
                          padding: const EdgeInsets.symmetric(horizontal: Spacing.large),
                          sliver: SliverList.separated(
                            itemCount: state.data.length,
                            separatorBuilder: (context, index) => const Gap(Spacing.medium),
                            itemBuilder: (context, index) {
                              final item = state.data[index];
                              return PeerVerificationListItem(
                                item: item,
                                timezone: timezone,
                                onTap: () {
                                  Navigator.of(context).push<bool>(
                                    MaterialPageRoute(
                                      builder: (_) => BlocProvider.value(
                                        value: bloc,
                                        child: PeerVerificationDetailScreen(item: item),
                                      ),
                                    ),
                                  );
                                },
                              );
                            },
                          ),
                        ),
                        if (!state.reachAtEnd && state.data.isNotEmpty)
                          const SliverPadding(
                            padding: EdgeInsetsDirectional.symmetric(vertical: Spacing.xSmall),
                            sliver: SliverToBoxAdapter(child: LoadingIndicator(size: 30)),
                          ),
                        const SliverGap(Spacing.xxxLarge),
                      ],
                    ),
                  ),
                );
              },
            ),
          ),
        ],
      ),
    );
  }
}
