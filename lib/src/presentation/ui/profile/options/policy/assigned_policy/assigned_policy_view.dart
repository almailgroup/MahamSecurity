import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:lottie/lottie.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/repository/policy_repository.dart';
import 'package:security_saas/src/data/services/network/response/policy_response.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';

import '../company/widgets/policy_card_widget.dart';
import 'logic/assigned_policy_bloc.dart';
import 'logic/assigned_policy_event.dart';
import 'logic/assigned_policy_state.dart';

// ---------------------------------------------------------------------------

class MyPolicyView extends StatelessWidget {
  const MyPolicyView({super.key});

  @override
  Widget build(BuildContext context) {
    return BlocProvider(
      create: (context) => AssignedPolicyBloc(
        const AssignedPolicyState(),
        policyRepository: RepositoryProvider.of<PolicyRepository>(context),
      )..add(const RefreshPaginationList()),
      child: const _AssignedPolicyBody(),
    );
  }
}

// ---------------------------------------------------------------------------

class _AssignedPolicyBody extends StatefulWidget {
  const _AssignedPolicyBody();

  @override
  State<_AssignedPolicyBody> createState() => _AssignedPolicyBodyState();
}

class _AssignedPolicyBodyState extends State<_AssignedPolicyBody> {
  late final TextEditingController _searchController;

  @override
  void initState() {
    super.initState();
    _searchController = TextEditingController();
  }

  @override
  void dispose() {
    _searchController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final l10n = context.localizations;
    final mediaQueryPadding = context.mediaQueryPadding;
    final bloc = context.read<AssignedPolicyBloc>();

    return Scaffold(
      appBar: CustomAppBar(title: l10n.myPolicy),
      body: SafeArea(
        top: false,
        child: RefreshIndicator(
          displacement: mediaQueryPadding.top + Spacing.small,
          onRefresh: () async => bloc.add(const RefreshPaginationList()),
          child: LoadMoreListener(
            onScrollToEnd: () => bloc.add(const LoadMorePaginationList()),
            child: Column(
              children: [
                // ── Search Field Header (Stays fixed at top during shimmer) ──
                Padding(
                  padding: const EdgeInsets.fromLTRB(Spacing.large, Spacing.xMedium, Spacing.large, Spacing.medium),
                  child: SearchTextField(
                    controller: _searchController,
                    onChanged: (q) => bloc.add(SearchAssignedPolicyEvent(q)),
                  ),
                ),

                // ── Body (Shimmer / Empty / Assigned List) ──────────────────
                Expanded(
                  child: BlocBuilder<AssignedPolicyBloc, PaginationListState<PolicyResponse>>(
                    builder: (context, state) {
                      final list = state.data;

                      // ── Loading shimmer ──────────────────────────────────
                      if (state.loading && list.isEmpty) {
                        return _buildShimmer();
                      }

                      // ── Empty state ──────────────────────────────────────
                      if (list.isEmpty) {
                        return _buildEmpty(l10n);
                      }

                      // ── List ─────────────────────────────────────────────
                      return Scrollbar(
                        child: CustomScrollView(
                          slivers: [
                            SliverSafeArea(
                              top: false,
                              bottom: false,
                              minimum: const EdgeInsets.symmetric(horizontal: Spacing.large),
                              sliver: SliverList.separated(
                                itemCount: list.length,
                                separatorBuilder: (_, _) => const Gap(Spacing.large),
                                itemBuilder: (_, index) => PolicyItemWidget(
                                  data: list[index],
                                  showActions: false,
                                  onTapEdit: () {},
                                  onTapDelete: () {},
                                ),
                              ),
                            ),
                            _buildBottomLoader(state),
                            SliverGap(mediaQueryPadding.bottom + Spacing.normal),
                          ],
                        ),
                      );
                    },
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }

  // ── Private helpers ───────────────────────────────────────────────────────

  Widget _buildShimmer() {
    return ListView.separated(
      padding: const EdgeInsets.symmetric(horizontal: Spacing.large),
      itemCount: 6,
      physics: const NeverScrollableScrollPhysics(),
      shrinkWrap: true,
      itemBuilder: (_, _) => const PolicyItemShimmer(showActions: false),
      separatorBuilder: (_, _) => const Gap(Spacing.large),
    );
  }

  Widget _buildEmpty(AppLocalizations l10n) {
    return Center(
      child: SingleChildScrollView(
        physics: const AlwaysScrollableScrollPhysics(),
        child: EmptyDataView(
          icon: LottieBuilder.asset(LottieFiles.emptyView, height: 200, fit: BoxFit.cover),
          title: l10n.noPolicyFound,
          description: '',
        ),
      ),
    );
  }

  Widget _buildBottomLoader(PaginationListState<PolicyResponse> state) {
    final showLoader = !state.reachAtEnd && state.data.isNotEmpty;
    return SliverVisibility(
      visible: showLoader,
      sliver: const SliverMainAxisGroup(
        slivers: [
          SliverPadding(
            padding: EdgeInsetsDirectional.symmetric(vertical: Spacing.xSmall),
            sliver: SliverToBoxAdapter(child: LoadingIndicator(size: 30)),
          ),
        ],
      ),
    );
  }
}
