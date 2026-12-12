const ValidationError = require('../utils/ValidationError');

function createMemberController({ memberService }) {
  return {
    async index(req, res) {
      res.render('members/index', { title: 'Team Members', members: await memberService.list() });
    },

    newForm(req, res) {
      res.render('members/form', { title: 'New Member', member: {}, errors: {}, action: '/members', method: 'POST' });
    },

    async create(req, res) {
      try {
        await memberService.create(req.body);
        res.redirect('/members?msg=created');
      } catch (err) {
        if (!(err instanceof ValidationError)) throw err;
        res.status(422).render('members/form', { title: 'New Member', member: req.body, errors: err.errors, action: '/members', method: 'POST' });
      }
    },

    async editForm(req, res, next) {
      const member = await memberService.get(req.params.id);
      if (!member) return next();
      res.render('members/form', { title: 'Edit Member', member, errors: {}, action: `/members/${member.id}`, method: 'PUT' });
    },

    async update(req, res, next) {
      try {
        const member = await memberService.update(req.params.id, req.body);
        if (!member) return next();
        res.redirect('/members?msg=updated');
      } catch (err) {
        if (!(err instanceof ValidationError)) throw err;
        res.status(422).render('members/form', { title: 'Edit Member', member: { ...req.body, id: req.params.id }, errors: err.errors, action: `/members/${req.params.id}`, method: 'PUT' });
      }
    },

    async photo(req, res, next) {
      const photo = await memberService.photo(req.params.id);
      if (!photo) return next();
      // The URL carries ?v=<photoAt>, so a new photo gets a new URL and this one can be cached for good.
      res.set('Cache-Control', 'public, max-age=31536000, immutable');
      res.type(photo.type).send(photo.data);
    },

    async destroy(req, res) {
      await memberService.remove(req.params.id);
      res.redirect('/members?msg=deleted');
    },
  };
}

module.exports = { createMemberController };
