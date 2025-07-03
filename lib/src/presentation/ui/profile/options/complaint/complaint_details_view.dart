import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:go_router/go_router.dart';
import 'package:security_saas/src/app/routes/routes.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/services/network/response/complaint_response_data.dart';
import 'package:security_saas/src/localization/generated/l10n.dart';
import 'package:security_saas/src/presentation/components/appbar.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/complaint/widgets/widgets.dart';
import 'package:security_saas/src/utils/enum.dart';
import '../../../../logic/user_profile/user_profile_bloc.dart';

class ComplaintDetailsView extends StatelessWidget {
  final ComplaintResponseData args;

  const ComplaintDetailsView({super.key, required this.args});

  @override
  Widget build(BuildContext context) {
    final userData = context.select<UserProfileBloc, UserData?>((value) => value.state.data);
    final rolePermissionList = context.select<UserProfileBloc, List<String>>((value) => value.state.rolePermissionList);
    UserType? userType = UserType.values.firstWhereOrNull((element) => element.value == userData?.userType);

    return Scaffold(
      appBar: CustomAppBar(title: AppLocalizations.of(context).complaintDetails),
      body: SafeArea(
        child: Padding(
          padding: PaddingValue.normal,
          child: ComplaintListItemView(
            isDetailView: true,
            data: args,
            showEditButton:
                {UserType.supervisor}.contains(userType)
                    ? (rolePermissionList.contains(RolePermissionEnum.complaintReply.key))
                    : true,
            showDeleteButton: false,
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
