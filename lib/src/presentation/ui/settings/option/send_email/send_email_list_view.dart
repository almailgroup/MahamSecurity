import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:lottie/lottie.dart';
import 'package:security_saas/src/app/routes/routes.dart';
import 'package:security_saas/src/core/logic/pagination_list.dart';
import 'package:security_saas/src/data/repository/send_email_repository.dart';
import 'package:security_saas/src/data/services/network/response/send_email_response_data.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/logic/user_profile/user_profile_bloc.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/settings/option/send_email/logic/send_email_list_bloc.dart';
import 'package:security_saas/src/presentation/ui/settings/option/send_email/logic/send_email_list_event.dart';
import 'package:security_saas/src/presentation/ui/settings/option/send_email/logic/send_email_list_state.dart';
import 'package:security_saas/src/presentation/ui/settings/option/send_email/view/send_email_view_dialog.dart';
import 'package:security_saas/src/presentation/ui/settings/option/send_email/widgets/widgets.dart';
import 'package:security_saas/src/utils/enum.dart';

import '../../../../../data/services/network/request/request.dart';

class SendEmailListScreen extends StatelessWidget {
  const SendEmailListScreen({super.key});

  @override
  Widget build(BuildContext context) {
    return BlocProvider(
      create: (context) => SendEmailListBloc(
        const SendEmailListState(),
        sendEmailRepository: RepositoryProvider.of<SendEmailRepository>(context),
      ),
      child: const _SendEmailListView(),
    );
  }
}

class _SendEmailListView extends StatefulWidget {
  const _SendEmailListView();

  @override
  State<_SendEmailListView> createState() => _SendEmailListViewState();
}

class _SendEmailListViewState extends State<_SendEmailListView> {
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
    final l10n = context.localizations;
    final mediaQueryPadding = context.mediaQueryPadding;
    final list = context.select<SendEmailListBloc, List<SendEmailData>>((value) => value.state.data);
    final bloc = context.read<SendEmailListBloc>();
    final loading = context.select<SendEmailListBloc, bool>((value) => value.state.loading);
    final error = context.select<SendEmailListBloc, Object?>((value) => value.state.error);
    final userType = UserType.fromValue(context.select<UserProfileBloc, int?>((value) => value.state.data?.userType));
    final rolePermissionList = context.select<UserProfileBloc, List<String>>((value) => value.state.rolePermissionList);
    final isCompanyRole = userType == UserType.companyRole;
    final canView = !isCompanyRole || rolePermissionList.contains(RolePermissionEnum.companySendEmailList.key);
    final canAdd = canView && (!isCompanyRole || rolePermissionList.contains(RolePermissionEnum.companySendEmailAdd.key));

    if (!canView) {
      return Scaffold(
        appBar: CustomAppBar(title: l10n.sendEmail),
        body: const AccessDeniedView(),
      );
    }

    Widget buildBody() {
      if (loading && list.isEmpty) {
        return ListView.separated(
          physics: const AlwaysScrollableScrollPhysics(),
          separatorBuilder: (context, index) => const Gap(Spacing.large),
          padding: const EdgeInsets.fromLTRB(Spacing.large, Spacing.large, Spacing.large, Spacing.normal),
          itemCount: 8,
          shrinkWrap: true,
          itemBuilder: (_, _) => const SendEmailListItemShimmer(),
        );
      }

      if (error != null && list.isEmpty) {
        return EmptyDataView(
          icon: LottieBuilder.asset(LottieFiles.emptyView, height: 200, fit: BoxFit.cover),
          title: l10n.sendEmailLoadError,
          description: l10n.pleaseTryAgainLater,
        );
      }

      if (list.isEmpty) {
        return EmptyDataView(
          icon: LottieBuilder.asset(LottieFiles.emptyView, height: 200, fit: BoxFit.cover),
          title: l10n.noSendEmailsFound,
          description: l10n.noSendEmailsFoundDesc,
        );
      }

      return Scrollbar(
        child: CustomScrollView(
          slivers: [
            SliverSendEmailList(
              itemCount: list.length,
              itemBuilder: (context, index) => SendEmailListItemView(
                data: list[index],
                index: index + 1,
                onTap: () => showSendEmailViewDialog(context, list[index]),
              ),
            ),
            _buildBottomLoader(context, list),
            SliverGap(mediaQueryPadding.bottom + Spacing.normal),
          ],
        ),
      );
    }

    return Scaffold(
      appBar: CustomAppBar(title: l10n.sendEmail),
      floatingActionButton: canAdd
          ? CommonFloatingButton(
              onPressed: () async {
                final result = await context.push<bool>('${context.currentPath}/add-send-email');
                if (result == true && context.mounted) {
                  context.read<SendEmailListBloc>().add(const RefreshPaginationList());
                }
              },
            )
          : null,
      body: SafeArea(
        top: false,
        child: Column(
          children: [
            Padding(
              padding: const EdgeInsets.symmetric(horizontal: Spacing.large).copyWith(top: Spacing.xMedium),
              child: SearchTextField(
                controller: _searchController,
                hasActiveFilter: (context.select<SendEmailListBloc, SendEmailListState>((bloc) => bloc.state as SendEmailListState).targetTypeFilter != null) ||
                    (context.select<SendEmailListBloc, SendEmailListState>((bloc) => bloc.state as SendEmailListState).fromDateFilter != null) ||
                    (context.select<SendEmailListBloc, SendEmailListState>((bloc) => bloc.state as SendEmailListState).toDateFilter != null),
                onChanged: (value) => bloc.add(SearchSendEmailList(value)),
                onTapFilter: () async {
                  final currentState = bloc.state as SendEmailListState;
                  final result = await showSendEmailFilterDialog(
                    context: context,
                    selectedTargetType: currentState.targetTypeFilter,
                    selectedFromDate: currentState.fromDateFilter,
                    selectedToDate: currentState.toDateFilter,
                    onClearFilter: (currentState.targetTypeFilter != null ||
                            currentState.fromDateFilter != null ||
                            currentState.toDateFilter != null)
                        ? () => bloc.add(const ChangeSendEmailFilter(
                              clearTargetType: true,
                              clearFromDate: true,
                              clearToDate: true,
                            ))
                        : null,
                  );
                  if (result == null) return;
                  bloc.add(ChangeSendEmailFilter(
                    targetType: result['targetType'] as SendTargetType?,
                    fromDate: result['fromDate'] as DateTime?,
                    toDate: result['toDate'] as DateTime?,
                    clearTargetType: result['targetType'] == null,
                    clearFromDate: result['fromDate'] == null,
                    clearToDate: result['toDate'] == null,
                  ));
                },
              ),
            ),
            Expanded(
              child: RefreshIndicator(
                displacement: mediaQueryPadding.top + Spacing.small,
                onRefresh: () {
                  bloc.add(const RefreshPaginationList());
                  return Future.value();
                },
                child: LoadMoreListener(
                  onScrollToEnd: () => bloc.add(const LoadMorePaginationList()),
                  child: buildBody(),
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildBottomLoader(BuildContext context, List<SendEmailData> list) {
    final reachAtEnd = context.select<SendEmailListBloc, bool>((value) => value.state.reachAtEnd);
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
  }
}
