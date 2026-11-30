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
import 'package:security_saas/src/utils/enum.dart';
import 'package:security_saas/src/utils/loading_dialog_handler.dart';

import 'logic/company_policy_bloc.dart';
import 'logic/company_policy_event.dart';
import 'logic/company_policy_state.dart';
import 'widgets/policy_card_widget.dart';
import 'widgets/policy_filter_dialog.dart';

bool _hasPolicyListPermission(List<String> permissions) {
  return permissions.contains(RolePermissionEnum.policyCreateList.key) ||
      permissions.contains(RolePermissionEnum.policyList.key) ||
      permissions.contains(RolePermissionEnum.policyListAlt.key);
}

class CompanyPolicyView extends StatelessWidget {
  const CompanyPolicyView({super.key});

  @override
  Widget build(BuildContext context) {
    return BlocProvider(
      create: (context) => CompanyPolicyBloc(
        const CompanyPolicyState(),
        policyRepository: RepositoryProvider.of<PolicyRepository>(context),
        loadingHandler: LoadingDialogHandler(context: context),
      )..add(const RefreshPaginationList()),
      child: const _CompanyPolicyView(),
    );
  }
}

// ---------------------------------------------------------------------------

class _CompanyPolicyView extends StatefulWidget {
  const _CompanyPolicyView();

  @override
  State<_CompanyPolicyView> createState() => _CompanyPolicyViewState();
}

class _CompanyPolicyViewState extends State<_CompanyPolicyView> {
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
    final list = context.select<CompanyPolicyBloc, List<PolicyResponse>>((b) => b.state.data);
    final loading = context.select<CompanyPolicyBloc, bool>((b) => b.state.loading);
    final mediaQueryPadding = context.mediaQueryPadding;
    final localizations = context.localizations;
    final bloc = context.read<CompanyPolicyBloc>();
    final userType = UserType.fromValue(context.select<UserProfileBloc, int?>((value) => value.state.data?.userType));
    final rolePermissionList = context.select<UserProfileBloc, List<String>>((value) => value.state.rolePermissionList);
    final isSupervisor = userType == UserType.companyRole;
    final canView = !isSupervisor || _hasPolicyListPermission(rolePermissionList);
    final canAdd = canView && (!isSupervisor || rolePermissionList.contains(RolePermissionEnum.addPolicy.key));
    final canEdit = !isSupervisor || rolePermissionList.contains(RolePermissionEnum.editPolicy.key);
    final canDelete = !isSupervisor || rolePermissionList.contains(RolePermissionEnum.deletePolicy.key);
    final canUpdateStatus = canView &&
        (!isSupervisor ||
            rolePermissionList.contains(RolePermissionEnum.policyStatus.key) ||
            rolePermissionList.contains(RolePermissionEnum.policyStatusAlt.key));

    if (!canView) {
      return Scaffold(
        appBar: CustomAppBar(title: localizations.createPolicy),
        body: const AccessDeniedView(),
      );
    }

    return Scaffold(
      appBar: CustomAppBar(title: localizations.createPolicy),
      floatingActionButton: canAdd
          ? CommonFloatingButton(
        onPressed: () => context
            .push('${context.currentPath}/add-update-policy')
            .then((value) {
              if (value == true && context.mounted) {
                bloc.add(const RefreshPaginationList());
              }
            }),
          )
          : null,
      body: SafeArea(
        top: false,
        child: RefreshIndicator(
          displacement: mediaQueryPadding.top + Spacing.small,
          onRefresh: () {
            bloc.add(const RefreshPaginationList());
            return Future.value();
          },
          child: LoadMoreListener(
            onScrollToEnd: () => bloc.add(const LoadMorePaginationList()),
            child: Column(
              children: [
                // ── Search + Filter Button ─────────────────────────────────
                Padding(
                  padding: const EdgeInsets.fromLTRB(Spacing.large, Spacing.xMedium, Spacing.large, Spacing.medium),
                  child: BlocSelector<CompanyPolicyBloc, PaginationListState<PolicyResponse>, bool>(
                    selector: (_) => bloc.isFilterApplied,
                    builder: (context, isFilterApplied) {
                      return SearchTextField(
                        controller: _searchController,
                        hasActiveFilter: isFilterApplied,
                        onChanged: (value) => bloc.add(SearchPolicyEvent(value)),
                        onTapFilter: () async {
                          final result = await showPolicyFilterDialog(
                            context: context,
                            selectedTargetType: bloc.targetTypeFilter,
                            selectedStatus: bloc.statusFilter,
                            onClearFilter: isFilterApplied
                                ? () => bloc.add(const ClearPolicyFilters())
                                : null,
                          );

                          if (result != null) {
                            bloc.add(
                              FilterPolicyEvent(
                                targetType: result['targetType'] as int?,
                                status: result['status'] as int?,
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
                        return _buildShimmer();
                      } else if (list.isEmpty) {
                        return _buildEmpty(localizations);
                      }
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
                                itemBuilder: (context, index) {
                                  final item = list[index];
                                  return PolicyItemWidget(
                                    data: item,
                                    showEditButton: canEdit,
                                    showDeleteButton: canDelete,
                                    showStatusButton: canUpdateStatus,
                                    onTapActiveInactive: () => showTogglePolicyStatusDialog(
                                      context,
                                      isActive: item.status == ActiveStatus.active.value,
                                      onConfirm: () {
                                        context.pop();
                                        bloc.add(
                                          TogglePolicyStatusEvent(item.id ?? '', () {
                                            showSuccessMessage(
                                              context: context,
                                              content: localizations.statusChanged,
                                            );
                                          }),
                                        );
                                      },
                                    ),
                                    onTapEdit: () => context
                                        .push(
                                          '${context.currentPath}/add-update-policy',
                                          extra: item,
                                        )
                                        .then((value) {
                                          if (value == true && context.mounted) {
                                            bloc.add(const RefreshPaginationList());
                                          }
                                        }),
                                    onTapDelete: () => showDeletePolicyDialog(
                                      context,
                                      onConfirm: () {
                                        context.pop();
                                        bloc.add(
                                          DeletePolicyEvent(item.id ?? '', () {
                                            showSuccessMessage(
                                              context: context,
                                              content: localizations.deletedSuccessfully,
                                            );
                                          }),
                                        );
                                      },
                                    ),
                                  );
                                },
                              ),
                            ),
                            _buildBottomLoader(list),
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

  Widget _buildShimmer() {
    return ListView.separated(
      padding: const EdgeInsets.symmetric(horizontal: Spacing.large),
      itemCount: 6,
      physics: const NeverScrollableScrollPhysics(),
      shrinkWrap: true,
      itemBuilder: (_, _) => const PolicyItemShimmer(showActions: true),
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
          description: l10n.addPolicyText,
        ),
      ),
    );
  }

  Widget _buildBottomLoader(List<PolicyResponse> list) {
    return Builder(
      builder: (context) {
        final reachAtEnd = context.select<CompanyPolicyBloc, bool>((b) => b.state.reachAtEnd);
        final showLoader = !reachAtEnd && list.isNotEmpty;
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
      },
    );
  }
}
