import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:lottie/lottie.dart';
import 'package:security_saas/src/app/routes/routes.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/services/network/response/complaint_response_data.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/complaint/logic/complaint_list_bloc.dart';
import 'package:security_saas/src/presentation/ui/profile/options/complaint/logic/complaint_list_state.dart';
import 'package:security_saas/src/presentation/ui/profile/options/complaint/widgets/widgets.dart';
import 'package:security_saas/src/utils/loading_dialog_handler.dart';

class ComplaintListScreen extends StatelessWidget {
  const ComplaintListScreen({super.key});

  @override
  Widget build(BuildContext context) {
    return BlocProvider<ComplaintListBloc>(
      create:
          (context) => ComplaintListBloc(
            const ComplaintListState(),
            taskRepository: RepositoryProvider.of(context),
            loadingHandler: LoadingDialogHandler(context: context),
          ),
      child: const _ComplaintListView(),
    );
  }
}

class _ComplaintListView extends StatefulWidget {
  const _ComplaintListView();

  @override
  State<_ComplaintListView> createState() => _ComplaintListViewState();
}

class _ComplaintListViewState extends State<_ComplaintListView> with TickerProviderStateMixin {
  @override
  void initState() {
    super.initState();
  }

  @override
  Widget build(BuildContext context) {
    final localizations = context.localizations;

    final mediaQueryPadding = context.mediaQueryPadding;

    final list = context.select<ComplaintListBloc, List<ComplaintResponseData>>((value) => value.state.data);

    final state = context.read<ComplaintListBloc>().state;

    return Scaffold(
      appBar: CustomAppBar(title: localizations.complaintList),
      body:
          (list.isEmpty || state.loading)
              ? SafeArea(
                child: EmptyStateView<ComplaintListBloc>(
                  loadingWidget: ListView.separated(
                    separatorBuilder: (context, index) {
                      return const Gap(Spacing.large);
                    },
                    padding: const EdgeInsets.symmetric(horizontal: Spacing.normal, vertical: 16),
                    itemCount: 20,
                    physics: const NeverScrollableScrollPhysics(),
                    shrinkWrap: true,
                    itemBuilder: (_, __) => const ComplaintListItemShimmer(),
                  ),
                  onRetry: () => context.read<ComplaintListBloc>().add(const FetchPaginationList()),
                  placeholder: EmptyDataView(
                    icon: LottieBuilder.asset(LottieFiles.emptyView, height: 200, fit: BoxFit.cover),
                    title: localizations.noComplaintListFound,
                    description: localizations.noComplaintListFoundDesc,
                  ),
                ),
              )
              : RefreshIndicator(
                displacement: mediaQueryPadding.top + Spacing.small,
                onRefresh: () {
                  context.read<ComplaintListBloc>().add(const RefreshPaginationList());
                  return Future.value();
                },
                child: LoadMoreListener(
                  onScrollToEnd: () => context.read<ComplaintListBloc>().add(const LoadMorePaginationList()),
                  child: SafeArea(
                    child: CustomScrollView(
                      slivers: [
                        const SliverGap(Spacing.normal),
                        SliverComplaintList(
                          itemCount: list.length,
                          itemBuilder:
                              (context, index) => ComplaintListItemView(
                                data: list[index],
                                onInfoIconTap: () {
                                  context.push('${context.currentPath}/complaint-details', extra: list[index]);
                                },
                              ),
                        ),
                        SliverGap(mediaQueryPadding.bottom + Spacing.normal),
                      ],
                    ),
                  ),
                ),
              ),
    );
  }
}
