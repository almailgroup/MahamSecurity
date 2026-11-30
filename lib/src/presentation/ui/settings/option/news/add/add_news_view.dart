import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:go_router/go_router.dart';
import 'package:security_saas/src/core/base/progress_status.dart';
import 'package:security_saas/src/data/repository/news_repository.dart';
import 'package:security_saas/src/data/services/network/response/news_response_data.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/settings/option/news/add/logic/add_news_cubit.dart';
import 'package:security_saas/src/presentation/ui/settings/option/news/add/logic/add_news_state.dart';
import 'package:security_saas/src/presentation/ui/settings/option/news/add/widgets/widgets.dart';
import 'package:security_saas/src/utils/aws_upload_file_helper.dart';
import 'package:security_saas/src/utils/loading_dialog_handler.dart';

class AddNewsView extends StatelessWidget {
  const AddNewsView({super.key, this.args});

  final NewsData? args;

  void _onStatusChanged(BuildContext context, AddNewsState state) {
    if (state.status case ProgressStatusSuccess<bool>()) {
      showSuccessMessage(
        context: context,
        content: args == null ? context.localizations.newsAdded : context.localizations.newsUpdatedSuccessfully,
      );
      context.pop(true);
    }
  }

  @override
  Widget build(BuildContext context) {
    return BlocProvider(
      create: (context) => AddNewsCubit(
        args: args,
        newsRepository: RepositoryProvider.of<NewsRepository>(context),
        amazonRepository: RepositoryProvider.of<AmazonRepository>(context),
        loadingHandler: LoadingDialogHandler(context: context),
      ),
      child: BlocListener<AddNewsCubit, AddNewsState>(
        listenWhen: (prev, curr) => prev.status != curr.status,
        listener: _onStatusChanged,
        child: _AddNewsView(isEdit: args != null),
      ),
    );
  }
}

class _AddNewsView extends StatelessWidget {
  const _AddNewsView({required this.isEdit});

  final bool isEdit;

  @override
  Widget build(BuildContext context) {
    final l10n = context.localizations;
    return Scaffold(
      appBar: CustomAppBar(title: isEdit ? l10n.updateNews : l10n.addNews),
      bottomNavigationBar: BottomButtonView(
        child: BlocSelector<AddNewsCubit, AddNewsState, bool>(
          selector: (state) => state.isValid,
          builder: (context, isValid) {
            return BlocSelector<AddNewsCubit, AddNewsState, bool>(
              selector: (state) => state.status is ProgressStatusProcessing,
              builder: (context, isBusy) {
                return ElevatedButton(
                  style: ElevatedButtonPrimaryStyle(context),
                  onPressed: !isValid || isBusy
                      ? null
                      : () {
                          context.hideKeyboard();
                          context.read<AddNewsCubit>().submit();
                        },
                  child: Text(
                    isEdit ? l10n.update : l10n.create,
                    style: TextStyle(color: context.colorScheme.onPrimary),
                  ),
                );
              },
            );
          },
        ),
      ),
      body: CustomScrollView(
        slivers: [
          SliverSafeArea(
            minimum: const EdgeInsets.all(Spacing.large),
            sliver: SliverToBoxAdapter(
              child: Center(
                child: ConstrainedBox(constraints: LayoutConstraints.forms, child: const Form(child: AddNewsForm())),
              ),
            ),
          ),
        ],
      ),
    );
  }
}
