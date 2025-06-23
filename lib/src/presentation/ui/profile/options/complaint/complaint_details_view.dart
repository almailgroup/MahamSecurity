import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import 'package:security_saas/src/app/routes/routes.dart';
import 'package:security_saas/src/data/services/network/response/complaint_response_data.dart';
import 'package:security_saas/src/localization/generated/l10n.dart';
import 'package:security_saas/src/presentation/components/appbar.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/complaint/widgets/widgets.dart';

class ComplaintDetailsView extends StatelessWidget {
  final ComplaintResponseData args;

  const ComplaintDetailsView({super.key, required this.args});

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: CustomAppBar(title: AppLocalizations.of(context).complaintDetails),
      body: SafeArea(
        child: Padding(
          padding: PaddingValue.normal,
          child: ComplaintListItemView(
            isDetailView: true,
            data: args,
            onUpdateTap: () {
              context.push(
                '${context.currentPath}/update-complaint',
                extra: ComplaintResponseData(
                  id: args.id,
                  reply: args.reply,
                  status: args.status,
                  replyDocuments: args.replyDocuments,
                ),
              );
            },
          ),
        ),
      ),
    );
  }
}
